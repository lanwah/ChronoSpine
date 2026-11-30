using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace ChronoSpine.Api.Ingest;

internal static class HtmlText
{
    public static string ToPlain(string html)
    {
        var noScript = Regex.Replace(
            html,
            "<(script|style)[^>]*>.*?</\\1>",
            " ",
            RegexOptions.IgnoreCase | RegexOptions.Singleline);
        var noTags = Regex.Replace(noScript, "<.*?>", " ");
        return Regex.Replace(WebUtility.HtmlDecode(noTags), "\\s+", " ").Trim();
    }

    /// <summary>
    /// Prefer Open Graph / meta description (SPA share pages often put the real body there),
    /// then append stripped body text.
    /// </summary>
    public static string ToIngestCorpus(string html)
    {
        var sb = new StringBuilder();
        var title = ReadMetaContent(html, "og:title") ?? ReadTitle(html);
        var ogDesc = ReadMetaContent(html, "og:description");
        var desc = ReadMetaContent(html, "description");
        var body = ToPlain(html);

        if (!string.IsNullOrWhiteSpace(title))
            sb.AppendLine($"Title: {title.Trim()}");
        if (!string.IsNullOrWhiteSpace(ogDesc))
            sb.AppendLine(ogDesc.Trim());
        if (!string.IsNullOrWhiteSpace(desc)
            && !string.Equals(desc.Trim(), ogDesc?.Trim(), StringComparison.Ordinal))
            sb.AppendLine(desc.Trim());

        // Keep body only when it adds substance beyond meta (avoid repeating tiny SPA shells).
        if (!string.IsNullOrWhiteSpace(body) && body.Length > 80)
        {
            var metaLen = (ogDesc?.Length ?? 0) + (desc?.Length ?? 0);
            if (body.Length > metaLen + 40
                || string.IsNullOrWhiteSpace(ogDesc))
            {
                sb.AppendLine();
                sb.AppendLine(body);
            }
        }

        var corpus = Regex.Replace(sb.ToString(), "\\s+\n", "\n").Trim();
        return corpus.Length > 0 ? corpus : body;
    }

    private static string? ReadTitle(string html)
    {
        var m = Regex.Match(html, "<title[^>]*>(.*?)</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline);
        if (!m.Success) return null;
        var t = ToPlain(m.Groups[1].Value);
        return string.IsNullOrWhiteSpace(t) ? null : t;
    }

    private static string? ReadMetaContent(string html, string nameOrProperty)
    {
        var pattern =
            $"<meta[^>]+(?:property|name)=[\"']{Regex.Escape(nameOrProperty)}[\"'][^>]*content=[\"']([^\"']*)[\"'][^>]*>|" +
            $"<meta[^>]+content=[\"']([^\"']*)[\"'][^>]*(?:property|name)=[\"']{Regex.Escape(nameOrProperty)}[\"'][^>]*>";
        var m = Regex.Match(html, pattern, RegexOptions.IgnoreCase | RegexOptions.Singleline);
        if (!m.Success) return null;
        var raw = m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value;
        var decoded = WebUtility.HtmlDecode(raw).Trim();
        return string.IsNullOrWhiteSpace(decoded) ? null : decoded;
    }
}
