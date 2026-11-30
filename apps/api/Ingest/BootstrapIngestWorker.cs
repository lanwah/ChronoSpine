using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

public sealed class BootstrapIngestWorker(IServiceScopeFactory scopeFactory, ILogger<BootstrapIngestWorker> logger) : BackgroundService
{
    private static readonly TimeSpan LoopInterval = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan RetryDelay = TimeSpan.FromMilliseconds(500);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Bootstrap ingest worker started.");
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessNextJobAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Bootstrap ingest worker loop failed.");
            }

            await Task.Delay(LoopInterval, stoppingToken);
        }
        logger.LogInformation("Bootstrap ingest worker stopped.");
    }

    private async Task ProcessNextJobAsync(CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ChronoSpineDbContext>();
        var extractor = scope.ServiceProvider.GetRequiredService<IUrlIngestExtractor>();
        var httpClientFactory = scope.ServiceProvider.GetRequiredService<IHttpClientFactory>();
        var now = DateTime.UtcNow;

        var job = await db.IngestJobs
            .OrderBy(x => x.CreatedAt)
            .FirstOrDefaultAsync(x => x.Status == "queued", cancellationToken);
        if (job is null) return;

        job.Status = "running";
        job.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            var discoverer = new BootstrapUrlDiscoverer(httpClientFactory.CreateClient("bootstrap-discovery"));
            var urls = await discoverer.DiscoverAsync(job.OfficialSiteUrl, job.MaxPages, cancellationToken);

            var existingSources = await db.IngestCandidates
                .Where(x => x.TimelineId == job.TimelineId)
                .Select(x => x.SourceUrl)
                .ToListAsync(cancellationToken);
            var seen = new HashSet<string>(existingSources, StringComparer.OrdinalIgnoreCase);
            var metrics = new BootstrapMetrics();

            foreach (var url in urls)
            {
                cancellationToken.ThrowIfCancellationRequested();
                metrics.Processed += 1;

                if (!seen.Add(url))
                {
                    metrics.Skipped += 1;
                    continue;
                }

                UrlIngestExtractionResult? extraction = null;
                for (var attempt = 1; attempt <= 2; attempt += 1)
                {
                    try
                    {
                        extraction = await extractor.ExtractAsync(url, cancellationToken);
                        break;
                    }
                    catch when (attempt < 2)
                    {
                        await Task.Delay(RetryDelay, cancellationToken);
                    }
                }

                if (extraction is null)
                {
                    metrics.Failed += 1;
                    continue;
                }

                var candidate = new IngestCandidate
                {
                    TimelineId = job.TimelineId,
                    SourceUrl = url,
                    SourceType = "official",
                    PublishedAtRaw = extraction.PublishedAtRaw,
                    PublishedAtNormalized = extraction.PublishedAtNormalized,
                    ProposedTitle = extraction.Title,
                    ProposedSummary = extraction.Summary,
                    ProposedDescription = extraction.Description,
                    ProposedTagsJson = JsonSerializer.Serialize(extraction.Tags),
                    EvidenceJson = JsonSerializer.Serialize(extraction.Evidence),
                    Confidence = extraction.Confidence,
                    ExtractionVersion = IngestServiceCollectionExtensions.ResolveExtractionVersion(extractor),
                    DedupeFingerprint = BuildDedupeFingerprint(url, extraction.Title, extraction.PublishedAtNormalized),
                    IngestStatus = "candidate",
                    PayloadJson = "{}",
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };
                db.IngestCandidates.Add(candidate);
                metrics.Created += 1;
            }

            job.CandidateCount += metrics.Created;
            job.Status = "completed";
            job.MetricsJson = JsonSerializer.Serialize(metrics);
            job.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            job.Status = "failed";
            job.ErrorMessage = ex.Message;
            job.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
            logger.LogError(ex, "Bootstrap ingest job {JobId} failed.", job.Id);
        }
    }

    private static string BuildDedupeFingerprint(string sourceUrl, string? title, DateTime? publishedAt) =>
        string.Join("|",
            NormalizeForFingerprint(new Uri(sourceUrl).Host),
            NormalizeForFingerprint(title ?? ""),
            publishedAt?.ToString("yyyy-MM-dd") ?? "");

    private static string NormalizeForFingerprint(string value) =>
        string.Join(' ', value.ToLowerInvariant().Split([' ', '\t', '\r', '\n'], StringSplitOptions.RemoveEmptyEntries));
}

internal sealed class BootstrapUrlDiscoverer(HttpClient http)
{
    private static readonly string[] ArticleHints = ["news", "blog", "press", "announcement", "update", "release"];

    public async Task<List<string>> DiscoverAsync(string officialSiteUrl, int maxPages, CancellationToken cancellationToken)
    {
        var target = new Uri(officialSiteUrl);
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { target.AbsoluteUri.TrimEnd('/') };

        foreach (var sitemapPath in new[] { "/sitemap.xml", "/sitemap_index.xml" })
        {
            if (set.Count >= maxPages) break;
            try
            {
                var xml = await http.GetStringAsync(new Uri(target, sitemapPath), cancellationToken);
                foreach (Match m in Regex.Matches(xml, "<loc>(.*?)</loc>", RegexOptions.IgnoreCase | RegexOptions.Singleline))
                {
                    var raw = WebUtility.HtmlDecode(m.Groups[1].Value).Trim();
                    if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri)) continue;
                    if (!IsSameHost(target, uri)) continue;
                    if (!LooksLikeArticle(uri.AbsolutePath)) continue;
                    set.Add(uri.AbsoluteUri.TrimEnd('/'));
                    if (set.Count >= maxPages) break;
                }
            }
            catch
            {
                // Best effort discovery; ignore sitemap failures.
            }
        }

        if (set.Count < maxPages)
        {
            try
            {
                var html = await http.GetStringAsync(target, cancellationToken);
                foreach (Match m in Regex.Matches(html, "<a[^>]+href=[\"']([^\"']+)[\"'][^>]*>", RegexOptions.IgnoreCase | RegexOptions.Singleline))
                {
                    var href = WebUtility.HtmlDecode(m.Groups[1].Value).Trim();
                    if (!Uri.TryCreate(target, href, out var uri)) continue;
                    if (!IsSameHost(target, uri)) continue;
                    if (!LooksLikeArticle(uri.AbsolutePath)) continue;
                    set.Add(uri.AbsoluteUri.TrimEnd('/'));
                    if (set.Count >= maxPages) break;
                }
            }
            catch
            {
                // Keep whatever we already discovered.
            }
        }

        return set.Take(maxPages).ToList();
    }

    private static bool IsSameHost(Uri baseUri, Uri candidate) =>
        string.Equals(baseUri.Host, candidate.Host, StringComparison.OrdinalIgnoreCase);

    private static bool LooksLikeArticle(string path)
    {
        var lower = path.ToLowerInvariant();
        return ArticleHints.Any(lower.Contains) || Regex.IsMatch(lower, @"\d{4}[-/]\d{1,2}");
    }
}

internal sealed class BootstrapMetrics
{
    public int Processed { get; set; }
    public int Created { get; set; }
    public int Skipped { get; set; }
    public int Failed { get; set; }
}
