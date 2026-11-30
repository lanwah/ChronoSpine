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
        try
        {
            await ReclaimInterruptedJobsAsync(stoppingToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Failed to reclaim interrupted bootstrap jobs.");
        }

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

    /// <summary>
    /// Jobs left in <c>running</c> after process crash/restart would never be picked again
    /// (worker only dequeues <c>queued</c>). Requeue them on startup.
    /// </summary>
    private async Task ReclaimInterruptedJobsAsync(CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ChronoSpineDbContext>();
        var interrupted = await db.IngestJobs
            .Where(x => x.Status == "running")
            .ToListAsync(cancellationToken);
        if (interrupted.Count == 0) return;

        var now = DateTime.UtcNow;
        foreach (var job in interrupted)
        {
            job.Status = "queued";
            job.ErrorMessage = null;
            job.UpdatedAt = now;
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogWarning("Requeued {Count} interrupted bootstrap job(s) left in running state.", interrupted.Count);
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

        var startCandidateCount = job.CandidateCount;
        job.Status = "running";
        job.ErrorMessage = null;
        job.MetricsJson = JsonSerializer.Serialize(new BootstrapMetrics(), MetricsJsonOpts);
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
            var metrics = new BootstrapMetrics { Discovered = urls.Count };
            await PersistProgressAsync(db, job, metrics, startCandidateCount, cancellationToken);

            foreach (var url in urls)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (!await IsStillRunningAsync(db, job.Id, cancellationToken))
                {
                    logger.LogInformation("Bootstrap job {JobId} was interrupted; aborting current pass.", job.Id);
                    return;
                }

                metrics.Processed += 1;

                if (!seen.Add(url))
                {
                    metrics.Skipped += 1;
                    await PersistProgressAsync(db, job, metrics, startCandidateCount, cancellationToken);
                    continue;
                }

                UrlIngestExtractionResult? extraction = null;
                string? lastError = null;
                for (var attempt = 1; attempt <= 2; attempt += 1)
                {
                    try
                    {
                        extraction = await extractor.ExtractAsync(url, cancellationToken);
                        break;
                    }
                    catch (Exception ex) when (attempt < 2)
                    {
                        lastError = TruncateError(ex.Message);
                        await Task.Delay(RetryDelay, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        lastError = TruncateError(ex.Message);
                    }
                }

                if (extraction is null)
                {
                    metrics.Failed += 1;
                    metrics.Failures.Add(new BootstrapFailureDto(url, lastError ?? "extraction failed"));
                    await PersistProgressAsync(db, job, metrics, startCandidateCount, cancellationToken);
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
                    DedupeFingerprint = IngestDedupe.BuildFingerprint(url, extraction.Title, extraction.PublishedAtNormalized),
                    IngestStatus = "candidate",
                    PayloadJson = "{}",
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };
                db.IngestCandidates.Add(candidate);
                metrics.Created += 1;
                await PersistProgressAsync(db, job, metrics, startCandidateCount, cancellationToken);
            }

            if (!await IsStillRunningAsync(db, job.Id, cancellationToken))
            {
                logger.LogInformation("Bootstrap job {JobId} was interrupted before completion write.", job.Id);
                return;
            }

            job.CandidateCount = startCandidateCount + metrics.Created;
            job.Status = "completed";
            job.MetricsJson = JsonSerializer.Serialize(metrics, MetricsJsonOpts);
            job.ErrorMessage = null;
            job.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            if (!await IsStillRunningAsync(db, job.Id, CancellationToken.None))
            {
                logger.LogWarning(ex, "Bootstrap job {JobId} failed after interrupt; leaving requeued status.", job.Id);
                return;
            }

            job.Status = "failed";
            job.ErrorMessage = TruncateError(ex.Message);
            job.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
            logger.LogError(ex, "Bootstrap ingest job {JobId} failed.", job.Id);
        }
    }

    private static async Task<bool> IsStillRunningAsync(
        ChronoSpineDbContext db,
        string jobId,
        CancellationToken cancellationToken)
    {
        var status = await db.IngestJobs.AsNoTracking()
            .Where(x => x.Id == jobId)
            .Select(x => x.Status)
            .SingleOrDefaultAsync(cancellationToken);
        return string.Equals(status, "running", StringComparison.OrdinalIgnoreCase);
    }

    private static async Task PersistProgressAsync(
        ChronoSpineDbContext db,
        IngestJob job,
        BootstrapMetrics metrics,
        int startCandidateCount,
        CancellationToken cancellationToken)
    {
        job.CandidateCount = startCandidateCount + metrics.Created;
        job.MetricsJson = JsonSerializer.Serialize(metrics, MetricsJsonOpts);
        job.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
    }

    private static readonly JsonSerializerOptions MetricsJsonOpts = new(JsonSerializerDefaults.Web);

    private static string TruncateError(string message) =>
        message.Length <= 400 ? message : message[..400] + "…";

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
    public int Discovered { get; set; }
    public int Processed { get; set; }
    public int Created { get; set; }
    public int Skipped { get; set; }
    public int Failed { get; set; }
    public List<BootstrapFailureDto> Failures { get; set; } = [];
}

internal sealed record BootstrapFailureDto(string Url, string Error);
