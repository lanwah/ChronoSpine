using System.Net;
using System.Text.RegularExpressions;

namespace ChronoSpine.Api.Ingest;

public interface IUrlIngestExtractor
{
    Task<UrlIngestExtractionResult> ExtractAsync(string nodeUrl, CancellationToken cancellationToken);
}

public sealed class UrlIngestExtractor(HttpClient httpClient) : IUrlIngestExtractor
{
    public async Task<UrlIngestExtractionResult> ExtractAsync(string nodeUrl, CancellationToken cancellationToken)
    {
        var html = await httpClient.GetStringAsync(nodeUrl, cancellationToken);
        var title = ReadTitle(html);
        var publishedAt = ReadPublishedAt(html);
        var summary = ReadSummary(html);
        var evidence = BuildEvidence(summary, nodeUrl);
        var confidence = EstimateConfidence(title, publishedAt, evidence.Count);
        var tags = GuessTags(nodeUrl, title, summary);
        return new UrlIngestExtractionResult(
            title,
            summary,
            summary,
            publishedAt.Raw,
            publishedAt.Normalized,
            evidence,
            confidence,
            tags);
    }

    private static string ReadTitle(string html)
    {
        var m = Regex.Match(html, "<title[^>]*>(.*?)</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline);
        var title = HtmlToText(m.Success ? m.Groups[1].Value : string.Empty);
        return string.IsNullOrWhiteSpace(title) ? "Untitled Source" : title.Trim();
    }

    private static (string? Raw, DateTime? Normalized) ReadPublishedAt(string html)
    {
        foreach (var key in PublishedTimeMetaNames)
        {
            var pattern = $"<meta[^>]+(?:property|name)=[\"']{Regex.Escape(key)}[\"'][^>]*content=[\"']([^\"']+)[\"'][^>]*>";
            var m = Regex.Match(html, pattern, RegexOptions.IgnoreCase | RegexOptions.Singleline);
            if (!m.Success) continue;
            var raw = WebUtility.HtmlDecode(m.Groups[1].Value).Trim();
            if (DateTimeOffset.TryParse(raw, out var dto))
                return (raw, dto.UtcDateTime);
            return (raw, null);
        }
        return (null, null);
    }

    private static string? ReadSummary(string html)
    {
        var matches = Regex.Matches(html, "<p[^>]*>(.*?)</p>", RegexOptions.IgnoreCase | RegexOptions.Singleline);
        if (matches.Count == 0) return null;

        var snippets = new List<string>(capacity: 3);
        foreach (Match match in matches)
        {
            var text = HtmlToText(match.Groups[1].Value).Trim();
            if (text.Length < 30) continue;
            snippets.Add(text);
            if (snippets.Count == 3) break;
        }

        if (snippets.Count == 0) return null;
        var summary = string.Join(" ", snippets);
        return summary.Length <= 800 ? summary : summary[..800];
    }

    private static List<IngestEvidenceDto> BuildEvidence(string? summary, string nodeUrl)
    {
        if (string.IsNullOrWhiteSpace(summary)) return [];
        var snippet = summary.Length <= 280 ? summary : summary[..280];
        return [new IngestEvidenceDto(snippet, "p:first", nodeUrl)];
    }

    private static double EstimateConfidence(string title, (string? Raw, DateTime? Normalized) publishedAt, int evidenceCount)
    {
        var score = 0.35;
        if (!string.IsNullOrWhiteSpace(title) && !string.Equals(title, "Untitled Source", StringComparison.Ordinal))
            score += 0.25;
        if (publishedAt.Normalized is not null) score += 0.25;
        if (evidenceCount > 0) score += 0.15;
        return Math.Min(score, 0.99);
    }

    private static string[] GuessTags(string nodeUrl, string title, string? summary)
    {
        var text = $"{nodeUrl} {title} {summary}".ToLowerInvariant();
        var tags = new List<string>();
        if (text.Contains("release") || text.Contains("launch")) tags.Add("发布");
        if (text.Contains("fund") || text.Contains("financing")) tags.Add("融资");
        if (text.Contains("partner")) tags.Add("合作");
        if (text.Contains("compliance") || text.Contains("regulation")) tags.Add("合规");
        return tags.Count == 0 ? ["采集"] : tags.Distinct(StringComparer.Ordinal).ToArray();
    }

    private static string HtmlToText(string value)
    {
        var noTags = Regex.Replace(value, "<.*?>", " ");
        var decoded = WebUtility.HtmlDecode(noTags);
        return Regex.Replace(decoded, "\\s+", " ").Trim();
    }

    private static readonly string[] PublishedTimeMetaNames =
    [
        "article:published_time",
        "og:published_time",
        "publish_date",
        "pubdate",
        "date"
    ];
}

public sealed record UrlIngestExtractionResult(
    string Title,
    string? Summary,
    string? Description,
    string? PublishedAtRaw,
    DateTime? PublishedAtNormalized,
    List<IngestEvidenceDto> Evidence,
    double Confidence,
    string[] Tags);
