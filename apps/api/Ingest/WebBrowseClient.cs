using System.Net;
using System.Text.RegularExpressions;

namespace ChronoSpine.Api.Ingest;

/// <summary>Best-effort page fetch + DuckDuckGo HTML search for session ingest tools.</summary>
public sealed class WebBrowseClient(IHttpClientFactory httpClientFactory, LlmOptions options)
{
    private static readonly Regex HrefTitle = new(
        @"<a[^>]+class=""result__a""[^>]+href=""([^""]+)""[^>]*>(.*?)</a>",
        RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);

    private static readonly Regex AbsoluteHttpUrl = new(
        @"https?://[^\s<>""']+",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public IReadOnlyList<string> ExtractUrls(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return [];
        return AbsoluteHttpUrl.Matches(text)
            .Select(m => TrimTrailingPunctuation(m.Value))
            .Where(u => Uri.TryCreate(u, UriKind.Absolute, out _))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(5)
            .ToList();
    }

    public async Task<string> FetchPlainAsync(string url, CancellationToken cancellationToken)
    {
        var http = httpClientFactory.CreateClient("ingest-page");
        var html = await http.GetStringAsync(url, cancellationToken);
        var plain = HtmlText.ToIngestCorpus(html);
        if (plain.Length > options.MaxContentChars)
            plain = plain[..options.MaxContentChars];
        return plain;
    }

    public async Task<IReadOnlyList<WebSearchHit>> SearchAsync(string query, CancellationToken cancellationToken)
    {
        var q = query.Trim();
        if (q.Length == 0) return [];

        var http = httpClientFactory.CreateClient("ingest-page");
        var uri = $"https://html.duckduckgo.com/html/?q={Uri.EscapeDataString(q)}";
        using var request = new HttpRequestMessage(HttpMethod.Get, uri);
        request.Headers.TryAddWithoutValidation("User-Agent", "ChronoSpineSessionIngest/1.0");
        using var response = await http.SendAsync(request, cancellationToken);
        var html = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException($"search failed ({(int)response.StatusCode})");

        var hits = new List<WebSearchHit>();
        foreach (Match m in HrefTitle.Matches(html))
        {
            var href = WebUtility.HtmlDecode(m.Groups[1].Value).Trim();
            var title = HtmlText.ToPlain(m.Groups[2].Value);
            if (string.IsNullOrWhiteSpace(title)) continue;

            var resolved = ResolveOutboundUrl(href);
            if (resolved is null) continue;
            hits.Add(new WebSearchHit(title.Trim(), resolved));
            if (hits.Count >= 5) break;
        }

        return hits;
    }

    /// <summary>
    /// Normalize search-result hrefs: protocol-relative //host → https, unwrap DDG uddg= redirects.
    /// Returns null when the link is not a fetchable http(s) URL.
    /// </summary>
    public static string? ResolveOutboundUrl(string href)
    {
        if (string.IsNullOrWhiteSpace(href)) return null;
        var raw = href.Trim();

        // Protocol-relative links parse as file:// with an empty Query; force https first.
        if (raw.StartsWith("//", StringComparison.Ordinal))
            raw = "https:" + raw;

        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
            return null;

        if (uri.Host.Contains("duckduckgo", StringComparison.OrdinalIgnoreCase))
        {
            var uddg = ExtractQueryValue(uri.Query, "uddg");
            if (string.IsNullOrWhiteSpace(uddg))
                return null;
            raw = Uri.UnescapeDataString(uddg);
            if (!Uri.TryCreate(raw, UriKind.Absolute, out uri))
                return null;
        }

        if (uri.Scheme is not ("http" or "https"))
            return null;

        return raw;
    }

    private static string TrimTrailingPunctuation(string url)
    {
        while (url.Length > 0 && ".,);]»”'".Contains(url[^1]))
            url = url[..^1];
        return url;
    }

    private static string? ExtractQueryValue(string query, string key)
    {
        if (string.IsNullOrEmpty(query)) return null;
        var q = query.StartsWith('?') ? query[1..] : query;
        foreach (var part in q.Split('&', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var eq = part.IndexOf('=');
            if (eq <= 0) continue;
            var k = part[..eq];
            if (!string.Equals(k, key, StringComparison.OrdinalIgnoreCase)) continue;
            return part[(eq + 1)..];
        }
        return null;
    }
}

public sealed record WebSearchHit(string Title, string Url);
