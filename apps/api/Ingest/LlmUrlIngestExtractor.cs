using System.Text.Json;
using System.Text.RegularExpressions;

namespace ChronoSpine.Api.Ingest;

/// <summary>
/// Fetch page text, then ask configured LLM (OpenAI or Anthropic protocol) for structured extraction.
/// Falls back to local HTML extractor when configured and LLM fails.
/// </summary>
public sealed class LlmUrlIngestExtractor(
    HttpClient pageHttp,
    ILlmChatClient llm,
    LlmOptions options,
    UrlIngestExtractor localFallback,
    ILogger<LlmUrlIngestExtractor> logger) : IUrlIngestExtractor
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public async Task<UrlIngestExtractionResult> ExtractAsync(string nodeUrl, CancellationToken cancellationToken)
    {
        string html;
        try
        {
            html = await pageHttp.GetStringAsync(nodeUrl, cancellationToken);
        }
        catch (Exception ex) when (options.FallbackToLocalOnError)
        {
            logger.LogWarning(ex, "Page fetch failed for {Url}; falling back to local extractor.", nodeUrl);
            return await localFallback.ExtractAsync(nodeUrl, cancellationToken);
        }

        var plain = HtmlToPlain(html);
        if (plain.Length > options.MaxContentChars)
            plain = plain[..options.MaxContentChars];

        try
        {
            var rawJson = await llm.CompleteJsonAsync(SystemPrompt, BuildUserPrompt(nodeUrl, plain), cancellationToken);
            return ParseExtraction(rawJson, nodeUrl);
        }
        catch (Exception ex) when (options.FallbackToLocalOnError)
        {
            logger.LogWarning(ex, "LLM extract failed for {Url} via {Provider}; falling back to local.", nodeUrl, llm.ProviderName);
            return await localFallback.ExtractAsync(nodeUrl, cancellationToken);
        }
    }

    public string ExtractionVersionTag =>
        $"llm-{llm.ProviderName}-{llm.ModelName}-v1";

    private static string BuildUserPrompt(string nodeUrl, string plainText) =>
        $"""
        Source URL: {nodeUrl}

        Page text:
        ---
        {plainText}
        ---

        Return ONLY one JSON object matching the schema. Do not invent facts not supported by the text.
        """;

    private const string SystemPrompt =
        """
        You extract timeline event candidates from web pages for ChronoSpine.
        Reply with a single JSON object only (no markdown), schema:
        {
          "title": string,
          "summary": string|null,
          "description": string|null,
          "publishedAtRaw": string|null,
          "publishedAtNormalized": string|null,
          "confidence": number,
          "tags": string[],
          "evidenceSnippets": [{ "snippet": string, "locator": string|null }]
        }
        Rules:
        - title is required and concise.
        - publishedAtNormalized must be ISO-8601 UTC when known, else null.
        - evidenceSnippets must quote short verbatim spans from the page (1-3 items). Empty only if page has no usable text.
        - confidence is 0..1 reflecting field completeness and evidence quality.
        - Do not fabricate dates, titles, or claims absent from the page.
        """;

    private static UrlIngestExtractionResult ParseExtraction(string rawJson, string nodeUrl)
    {
        using var doc = JsonDocument.Parse(rawJson);
        var root = doc.RootElement;
        var title = root.TryGetProperty("title", out var t) ? t.GetString()?.Trim() : null;
        if (string.IsNullOrWhiteSpace(title)) title = "Untitled Source";

        var summary = root.TryGetProperty("summary", out var s) ? NullIfBlank(s.GetString()) : null;
        var description = root.TryGetProperty("description", out var d) ? NullIfBlank(d.GetString()) : summary;
        var publishedAtRaw = root.TryGetProperty("publishedAtRaw", out var pr) ? NullIfBlank(pr.GetString()) : null;
        DateTime? publishedAtNormalized = null;
        if (root.TryGetProperty("publishedAtNormalized", out var pn) && pn.ValueKind == JsonValueKind.String)
        {
            var raw = pn.GetString();
            if (!string.IsNullOrWhiteSpace(raw) && DateTimeOffset.TryParse(raw, out var dto))
                publishedAtNormalized = dto.UtcDateTime;
        }

        var confidence = 0.5;
        if (root.TryGetProperty("confidence", out var c) && c.TryGetDouble(out var conf))
            confidence = Math.Clamp(conf, 0, 1);

        var tags = new List<string>();
        if (root.TryGetProperty("tags", out var tagsEl) && tagsEl.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in tagsEl.EnumerateArray())
            {
                var tag = item.GetString()?.Trim();
                if (!string.IsNullOrWhiteSpace(tag)) tags.Add(tag);
            }
        }

        var evidence = new List<IngestEvidenceDto>();
        if (root.TryGetProperty("evidenceSnippets", out var ev) && ev.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in ev.EnumerateArray())
            {
                var snippet = item.TryGetProperty("snippet", out var sn) ? sn.GetString()?.Trim() : null;
                if (string.IsNullOrWhiteSpace(snippet)) continue;
                var locator = item.TryGetProperty("locator", out var loc) ? NullIfBlank(loc.GetString()) : null;
                evidence.Add(new IngestEvidenceDto(snippet, locator, nodeUrl));
            }
        }

        if (evidence.Count == 0 && !string.IsNullOrWhiteSpace(summary))
            evidence.Add(new IngestEvidenceDto(summary.Length <= 280 ? summary : summary[..280], "llm:summary", nodeUrl));

        return new UrlIngestExtractionResult(
            title,
            summary,
            description,
            publishedAtRaw,
            publishedAtNormalized,
            evidence,
            confidence,
            tags.Count == 0 ? ["采集"] : tags.Distinct(StringComparer.Ordinal).ToArray());
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string HtmlToPlain(string html)
    {
        var noScript = Regex.Replace(html, "<(script|style)[^>]*>.*?</\\1>", " ", RegexOptions.IgnoreCase | RegexOptions.Singleline);
        var noTags = Regex.Replace(noScript, "<.*?>", " ");
        return Regex.Replace(System.Net.WebUtility.HtmlDecode(noTags), "\\s+", " ").Trim();
    }
}
