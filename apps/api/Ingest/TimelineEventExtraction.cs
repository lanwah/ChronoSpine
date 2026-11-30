using System.Text.Json;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

/// <summary>Shared multi-event JSON schema parse + candidate materialization.</summary>
public static class TimelineEventExtraction
{
    public const string MultiEventSystemPrompt = """
        You extract timeline event candidates for ChronoSpine from research material.
        Reply with a single JSON object only (no markdown):
        {
          "events": [
            {
              "title": string,
              "summary": string|null,
              "description": string|null,
              "publishedAtRaw": string|null,
              "publishedAtNormalized": string|null,
              "confidence": number,
              "tags": string[],
              "evidenceSnippets": [{ "snippet": string, "locator": string|null, "url": string|null }]
            }
          ]
        }
        Rules:
        - Split the material into distinct dated (or date-approximate) milestone events.
        - Only use facts present in the material; do not invent.
        - publishedAtNormalized must be ISO-8601 UTC when known, else null.
          Prefer a representative date for the event (founding day, financing month midpoint, etc.).
        - evidenceSnippets must quote short spans from the material.
        - confidence is 0..1; keep modest when dates are uncertain.
        - Skip vague items without a usable title.
        - Prefer 5–20 concrete events when the material supports them.
        """;

    public static string NormalizeLlmJson(string raw) =>
        AnthropicChatClient.ExtractJsonObject(raw);

    public static List<ExtractedTimelineEvent> ParseEvents(string rawJson)
    {
        using var doc = JsonDocument.Parse(rawJson);
        var root = doc.RootElement;
        if (!root.TryGetProperty("events", out var arr) || arr.ValueKind != JsonValueKind.Array)
            return [];

        var list = new List<ExtractedTimelineEvent>();
        foreach (var item in arr.EnumerateArray())
        {
            var title = item.TryGetProperty("title", out var t) ? t.GetString()?.Trim() : null;
            if (string.IsNullOrWhiteSpace(title)) continue;

            var summary = NullIfBlank(item, "summary");
            var description = NullIfBlank(item, "description") ?? summary;
            var publishedAtRaw = NullIfBlank(item, "publishedAtRaw");
            DateTime? publishedAtNormalized = null;
            if (item.TryGetProperty("publishedAtNormalized", out var pn)
                && pn.ValueKind == JsonValueKind.String
                && DateTimeOffset.TryParse(pn.GetString(), out var dto))
            {
                publishedAtNormalized = dto.UtcDateTime;
            }

            var confidence = 0.55;
            if (item.TryGetProperty("confidence", out var c) && c.TryGetDouble(out var conf))
                confidence = conf;

            var tags = new List<string>();
            if (item.TryGetProperty("tags", out var tagsEl) && tagsEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var tag in tagsEl.EnumerateArray())
                {
                    var s = tag.GetString()?.Trim();
                    if (!string.IsNullOrWhiteSpace(s)) tags.Add(s);
                }
            }

            var evidence = new List<IngestEvidenceDto>();
            if (item.TryGetProperty("evidenceSnippets", out var ev) && ev.ValueKind == JsonValueKind.Array)
            {
                foreach (var e in ev.EnumerateArray())
                {
                    var snippet = e.TryGetProperty("snippet", out var sn) ? sn.GetString()?.Trim() : null;
                    if (string.IsNullOrWhiteSpace(snippet)) continue;
                    var locator = e.TryGetProperty("locator", out var loc) ? NullIfBlank(loc) : null;
                    var url = e.TryGetProperty("url", out var u) ? NullIfBlank(u) : null;
                    evidence.Add(new IngestEvidenceDto(snippet, locator, url));
                }
            }

            list.Add(new ExtractedTimelineEvent(
                title,
                summary,
                description,
                publishedAtRaw,
                publishedAtNormalized,
                confidence,
                tags.ToArray(),
                evidence));
        }

        return list;
    }

    public static List<IngestCandidate> MaterializeCandidates(
        ChronoSpineDbContext db,
        string timelineId,
        string sourceUrl,
        string sourceType,
        string extractionVersion,
        string[] defaultTags,
        double confidenceCap,
        IReadOnlyList<ExtractedTimelineEvent> events,
        object? payload = null)
    {
        var now = DateTime.UtcNow;
        var created = new List<IngestCandidate>();
        var jsonOpts = new JsonSerializerOptions(JsonSerializerDefaults.Web);

        foreach (var ev in events)
        {
            var evidence = ev.Evidence.Count > 0
                ? ev.Evidence.Select(e => new IngestEvidenceDto(
                    e.Snippet,
                    e.Locator,
                    string.IsNullOrWhiteSpace(e.Url) ? sourceUrl : e.Url)).ToList()
                : [new IngestEvidenceDto(
                    Truncate(ev.Summary ?? ev.Title, 280),
                    "extract:summary",
                    sourceUrl)];

            var confidence = Math.Min(Math.Clamp(ev.Confidence, 0, 1), confidenceCap);
            var tags = ev.Tags.Length == 0 ? defaultTags : ev.Tags;

            var candidate = new IngestCandidate
            {
                TimelineId = timelineId,
                SourceUrl = sourceUrl,
                SourceType = sourceType,
                IngestStatus = "candidate",
                Confidence = confidence,
                PublishedAtRaw = ev.PublishedAtRaw,
                PublishedAtNormalized = ev.PublishedAtNormalized,
                ProposedTitle = ev.Title,
                ProposedSummary = ev.Summary,
                ProposedDescription = ev.Description,
                ProposedTagsJson = JsonSerializer.Serialize(tags),
                EvidenceJson = JsonSerializer.Serialize(evidence),
                PayloadJson = payload is null ? "{}" : JsonSerializer.Serialize(payload, jsonOpts),
                ExtractionVersion = extractionVersion,
                DedupeFingerprint = IngestDedupe.BuildFingerprint(sourceUrl, ev.Title, ev.PublishedAtNormalized),
                CreatedAt = now,
                UpdatedAt = now,
            };
            db.IngestCandidates.Add(candidate);
            created.Add(candidate);
        }

        return created;
    }

    private static string? NullIfBlank(JsonElement parent, string name) =>
        parent.TryGetProperty(name, out var el) ? NullIfBlank(el) : null;

    private static string? NullIfBlank(JsonElement el)
    {
        if (el.ValueKind != JsonValueKind.String) return null;
        var s = el.GetString();
        return string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    }

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max] + "…";
}

public sealed record ExtractedTimelineEvent(
    string Title,
    string? Summary,
    string? Description,
    string? PublishedAtRaw,
    DateTime? PublishedAtNormalized,
    double Confidence,
    string[] Tags,
    List<IngestEvidenceDto> Evidence);
