using System.Text.Json;
using System.Text.RegularExpressions;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

/// <summary>External agent → candidate pool (see plans/agent-ingest.md).</summary>
public static class AgentCandidateIngest
{
    public const string SourceType = "agent";
    public const string ExtractionVersion = "agent-submit-v1";
    public const double ConfidenceCap = 0.75;
    public const int MaxEventsPerRequest = 50;

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    private static readonly Regex NonUriToken = new(@"[^a-zA-Z0-9._~-]+", RegexOptions.Compiled);

    public static List<IngestCandidate> Materialize(
        ChronoSpineDbContext db,
        string timelineId,
        AgentProvenanceInput? provenance,
        IReadOnlyList<AgentEventInput> events)
    {
        if (events.Count == 0)
            throw new InvalidOperationException("events 不能为空。");
        if (events.Count > MaxEventsPerRequest)
            throw new InvalidOperationException($"单次最多提交 {MaxEventsPerRequest} 条事件。");

        var producer = NormalizeToken(provenance?.Producer, "other");
        var runId = NormalizeOptionalToken(provenance?.RunId);
        var payload = new
        {
            provenance = new
            {
                producer,
                model = NullIfBlank(provenance?.Model),
                tool = NullIfBlank(provenance?.Tool) ?? "http",
                runId,
                conversationId = NullIfBlank(provenance?.ConversationId),
            },
        };
        var payloadJson = JsonSerializer.Serialize(payload, JsonOpts);
        var now = DateTime.UtcNow;
        var created = new List<IngestCandidate>(events.Count);

        // Persist earliest-first; stagger CreatedAt so tiebreakers stay chronological.
        var ordered = events
            .Select((ev, index) => (ev, index))
            .OrderBy(x => x.ev.PublishedAtNormalized == null)
            .ThenBy(x => x.ev.PublishedAtNormalized)
            .ThenBy(x => x.index)
            .ToList();

        for (var j = 0; j < ordered.Count; j++)
        {
            var (ev, index) = ordered[j];
            var title = NullIfBlank(ev.Title)
                ?? throw new InvalidOperationException($"events[{index}].title 不能为空。");

            var evidence = NormalizeEvidence(ev.EvidenceSnippets);
            if (evidence.Count == 0)
                throw new InvalidOperationException($"events[{index}] 必须包含至少一条非空 evidenceSnippets。");

            var sourceUrl = ResolveSourceUrl(ev.SourceUrl, producer, runId, index);
            var confidence = Math.Min(Math.Clamp(ev.Confidence ?? 0.6, 0, 1), ConfidenceCap);
            var tags = (ev.Tags ?? [])
                .Where(t => !string.IsNullOrWhiteSpace(t))
                .Select(t => t.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            var stamp = now.AddTicks(j);
            var candidate = new IngestCandidate
            {
                TimelineId = timelineId,
                SourceUrl = sourceUrl,
                SourceType = SourceType,
                IngestStatus = "candidate",
                Confidence = confidence,
                PublishedAtRaw = NullIfBlank(ev.PublishedAtRaw),
                PublishedAtNormalized = ev.PublishedAtNormalized,
                ProposedTitle = title,
                ProposedSummary = NullIfBlank(ev.Summary),
                ProposedDescription = NullIfBlank(ev.Description) ?? NullIfBlank(ev.Summary),
                ProposedTagsJson = JsonSerializer.Serialize(tags),
                EvidenceJson = JsonSerializer.Serialize(evidence),
                PayloadJson = payloadJson,
                ExtractionVersion = ExtractionVersion,
                DedupeFingerprint = IngestDedupe.BuildFingerprint(sourceUrl, title, ev.PublishedAtNormalized),
                CreatedAt = stamp,
                UpdatedAt = stamp,
            };
            db.IngestCandidates.Add(candidate);
            created.Add(candidate);
        }

        return created;
    }

    public static SourceRef BuildEventSource(IngestCandidate candidate, IReadOnlyList<IngestEvidenceDto> evidence)
    {
        var producer = ReadProducer(candidate.PayloadJson) ?? "other";
        var title = NullIfBlank(candidate.ProposedTitle);
        var firstHttps = evidence
            .Select(e => NullIfBlank(e.Url))
            .FirstOrDefault(u => u is not null && IsHttpUrl(u));

        var url = IsAgentUri(candidate.SourceUrl) && firstHttps is not null
            ? firstHttps
            : candidate.SourceUrl;

        var label = title is not null
            ? Truncate(title, 80)
            : firstHttps is not null
                ? Truncate(firstHttps, 80)
                : $"Agent ({producer})";

        return new SourceRef(label, producer, url, candidate.PublishedAtNormalized);
    }

    public static bool IsAgentSource(string? sourceType) =>
        string.Equals(sourceType, SourceType, StringComparison.OrdinalIgnoreCase);

    public static bool IsAgentUri(string? url) =>
        !string.IsNullOrWhiteSpace(url)
        && url.StartsWith("agent://", StringComparison.OrdinalIgnoreCase);

    private static List<IngestEvidenceDto> NormalizeEvidence(IReadOnlyList<IngestEvidenceDto>? raw)
    {
        if (raw is null || raw.Count == 0) return [];
        var list = new List<IngestEvidenceDto>();
        foreach (var item in raw)
        {
            var snippet = NullIfBlank(item.Snippet);
            if (snippet is null) continue;
            var url = NullIfBlank(item.Url);
            var locator = NullIfBlank(item.Locator)
                ?? (url is null ? "agent:claim" : null);
            list.Add(new IngestEvidenceDto(snippet, locator, url));
        }
        return list;
    }

    private static string ResolveSourceUrl(string? raw, string producer, string? runId, int index)
    {
        var trimmed = NullIfBlank(raw);
        if (trimmed is null)
            return runId is not null
                ? $"agent://{producer}/{runId}"
                : $"agent://{producer}/{index}";

        if (IsAgentUri(trimmed))
            return trimmed;

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            throw new InvalidOperationException($"sourceUrl 必须是 http(s) 或 agent:// 伪 URI：{trimmed}");

        return trimmed;
    }

    private static string? ReadProducer(string? payloadJson)
    {
        if (string.IsNullOrWhiteSpace(payloadJson)) return null;
        try
        {
            using var doc = JsonDocument.Parse(payloadJson);
            if (!doc.RootElement.TryGetProperty("provenance", out var prov)) return null;
            if (!prov.TryGetProperty("producer", out var p)) return null;
            return NullIfBlank(p.GetString());
        }
        catch
        {
            return null;
        }
    }

    private static bool IsHttpUrl(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    private static string NormalizeToken(string? value, string fallback)
    {
        var t = NormalizeOptionalToken(value);
        return t ?? fallback;
    }

    private static string? NormalizeOptionalToken(string? value)
    {
        var raw = NullIfBlank(value);
        if (raw is null) return null;
        var cleaned = NonUriToken.Replace(raw, "-").Trim('-');
        return string.IsNullOrWhiteSpace(cleaned) ? null : cleaned.ToLowerInvariant();
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max] + "…";
}

public sealed record AgentProvenanceInput(
    string? Producer,
    string? Model,
    string? Tool,
    string? RunId,
    string? ConversationId);

public sealed record AgentEventInput(
    string? Title,
    string? Summary,
    string? Description,
    string? PublishedAtRaw,
    DateTime? PublishedAtNormalized,
    double? Confidence,
    string[]? Tags,
    string? SourceUrl,
    List<IngestEvidenceDto>? EvidenceSnippets);
