using System.Text.Json;
using System.Text.RegularExpressions;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

/// <summary>
/// First-cut dedupe / same-topic rules: exact fingerprint, or same host + close date + title similarity.
/// </summary>
public static class IngestDedupe
{
    public const double SameTopicTitleThreshold = 0.5;
    public const int SameTopicDayWindow = 3;

    public const string KindExact = "exact";
    public const string KindSameTopic = "same_topic";
    public const string TargetNode = "node";
    public const string TargetCandidate = "candidate";

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    private static readonly Regex NonWord = new(@"[^\p{L}\p{N}]+", RegexOptions.Compiled | RegexOptions.CultureInvariant);

    public static string BuildFingerprint(string sourceUrl, string? title, DateTime? publishedAt)
    {
        var host = TryHost(sourceUrl) ?? "";
        return string.Join("|",
            NormalizeText(host),
            NormalizeText(title ?? ""),
            publishedAt?.ToString("yyyy-MM-dd") ?? "");
    }

    public static string NormalizeText(string value) =>
        string.Join(' ', value.ToLowerInvariant().Split([' ', '\t', '\r', '\n'], StringSplitOptions.RemoveEmptyEntries));

    public static double TitleSimilarity(string? a, string? b)
    {
        var left = Tokenize(a);
        var right = Tokenize(b);
        if (left.Count == 0 || right.Count == 0) return 0;
        var intersection = left.Intersect(right, StringComparer.Ordinal).Count();
        var union = left.Union(right, StringComparer.Ordinal).Count();
        return union == 0 ? 0 : (double)intersection / union;
    }

    public static bool IsSameHost(string? urlA, string? urlB)
    {
        var ha = TryHost(urlA);
        var hb = TryHost(urlB);
        return ha is not null && hb is not null
            && string.Equals(ha, hb, StringComparison.OrdinalIgnoreCase);
    }

    public static bool IsCloseDate(DateTime? a, DateTime? b, int dayWindow = SameTopicDayWindow)
    {
        if (a is null || b is null) return false;
        return Math.Abs((a.Value.Date - b.Value.Date).TotalDays) <= dayWindow;
    }

    public static List<DedupeMatch> FindMatches(
        IngestCandidate candidate,
        IEnumerable<EventNode> nodes,
        IEnumerable<IngestCandidate> peerCandidates)
    {
        var results = new List<DedupeMatch>();
        var fingerprint = string.IsNullOrWhiteSpace(candidate.DedupeFingerprint)
            ? BuildFingerprint(candidate.SourceUrl, candidate.ProposedTitle, candidate.PublishedAtNormalized)
            : candidate.DedupeFingerprint;

        foreach (var node in nodes)
        {
            var source = ReadSource(node.EventSourceJson);
            var nodeUrl = source?.Url ?? "";
            var nodeFp = BuildFingerprint(nodeUrl, node.Title, node.OccurredAt);
            if (!string.IsNullOrWhiteSpace(fingerprint)
                && string.Equals(fingerprint, nodeFp, StringComparison.Ordinal))
            {
                results.Add(new DedupeMatch(KindExact, TargetNode, node.Id, node.Title, nodeUrl, 1, nodeFp));
                continue;
            }

            var score = TitleSimilarity(candidate.ProposedTitle, node.Title);
            if (score >= SameTopicTitleThreshold
                && IsSameHost(candidate.SourceUrl, nodeUrl)
                && IsCloseDate(candidate.PublishedAtNormalized, node.OccurredAt))
            {
                results.Add(new DedupeMatch(KindSameTopic, TargetNode, node.Id, node.Title, nodeUrl, score, nodeFp));
            }
        }

        foreach (var peer in peerCandidates)
        {
            if (string.Equals(peer.Id, candidate.Id, StringComparison.Ordinal)) continue;
            var peerFp = string.IsNullOrWhiteSpace(peer.DedupeFingerprint)
                ? BuildFingerprint(peer.SourceUrl, peer.ProposedTitle, peer.PublishedAtNormalized)
                : peer.DedupeFingerprint!;

            if (!string.IsNullOrWhiteSpace(fingerprint)
                && string.Equals(fingerprint, peerFp, StringComparison.Ordinal))
            {
                results.Add(new DedupeMatch(
                    KindExact,
                    TargetCandidate,
                    peer.Id,
                    peer.ProposedTitle,
                    peer.SourceUrl,
                    1,
                    peerFp));
                continue;
            }

            var score = TitleSimilarity(candidate.ProposedTitle, peer.ProposedTitle);
            if (score >= SameTopicTitleThreshold
                && IsSameHost(candidate.SourceUrl, peer.SourceUrl)
                && IsCloseDate(candidate.PublishedAtNormalized, peer.PublishedAtNormalized))
            {
                results.Add(new DedupeMatch(
                    KindSameTopic,
                    TargetCandidate,
                    peer.Id,
                    peer.ProposedTitle,
                    peer.SourceUrl,
                    score,
                    peerFp));
            }
        }

        return results
            .OrderByDescending(x => x.Kind == KindExact)
            .ThenByDescending(x => x.Score)
            .ThenBy(x => x.Title, StringComparer.OrdinalIgnoreCase)
            .Take(8)
            .ToList();
    }

    public static HashSet<string> Tokenize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return [];
        var cleaned = NonWord.Replace(NormalizeText(value), " ").Trim();
        if (cleaned.Length == 0) return [];

        var hasCjk = cleaned.Any(IsCjk);
        if (!hasCjk)
            return cleaned.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet(StringComparer.Ordinal);

        var chars = cleaned.Replace(" ", "");
        var set = new HashSet<string>(StringComparer.Ordinal);
        if (chars.Length == 1)
        {
            set.Add(chars);
            return set;
        }

        for (var i = 0; i < chars.Length - 1; i += 1)
            set.Add(chars[i..(i + 2)]);
        return set;
    }

    private static bool IsCjk(char c) =>
        c is >= '\u4e00' and <= '\u9fff'
            or >= '\u3400' and <= '\u4dbf'
            or >= '\uf900' and <= '\ufaff';

    private static string? TryHost(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        return Uri.TryCreate(url, UriKind.Absolute, out var uri) ? uri.Host : null;
    }

    private static SourceRefDto? ReadSource(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<SourceRefDto>(json, JsonOpts);
        }
        catch
        {
            return null;
        }
    }

    private sealed record SourceRefDto(string? Label, string? Publisher, string? Url, DateTime? OccurredAt);
}

public sealed record DedupeMatch(
    string Kind,
    string TargetType,
    string TargetId,
    string? Title,
    string? SourceUrl,
    double Score,
    string? Fingerprint);
