using System.Text;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

/// <summary>
/// One-shot ingest: URL and/or topic → gather text → LLM multi-event extract → candidates.
/// </summary>
public sealed class AnalyzeIngestService(
    LlmOptions llmOptions,
    ILlmChatClient? llm,
    WebBrowseClient browse,
    ILogger<AnalyzeIngestService> logger)
{
    public bool LlmAvailable => llm is not null && llmOptions.UseLlm;

    public string ExtractionVersionTag =>
        llm is null
            ? "analyze-local-unavailable"
            : $"analyze-llm-{llm.ProviderName}-{llm.ModelName}-v1";

    public async Task<List<IngestCandidate>> AnalyzeAsync(
        ChronoSpineDbContext db,
        string timelineId,
        string? sourceUrl,
        string? topic,
        CancellationToken cancellationToken)
    {
        if (!LlmAvailable || llm is null)
            throw new InvalidOperationException("智能采集需要配置 Llm:Provider（OpenAI/Anthropic）与 ApiKey。");

        var url = string.IsNullOrWhiteSpace(sourceUrl) ? null : sourceUrl.Trim();
        var topicText = string.IsNullOrWhiteSpace(topic) ? null : topic.Trim();
        if (url is null && topicText is null)
            throw new InvalidOperationException("请至少提供 sourceUrl 或 topic。");
        if (url is not null && !Uri.TryCreate(url, UriKind.Absolute, out _))
            throw new InvalidOperationException("sourceUrl 必须是绝对 URL。");

        var corpus = await GatherCorpusAsync(url, topicText, cancellationToken);
        if (string.IsNullOrWhiteSpace(corpus) || corpus.Length < 40)
            throw new InvalidOperationException("未能从地址/话题收集到足够文本，请换一个可公开访问的链接或更具体的话题。");

        var userPrompt = BuildUserPrompt(url, topicText, corpus);
        string raw;
        try
        {
            raw = await llm.CompleteJsonAsync(
                TimelineEventExtraction.MultiEventSystemPrompt,
                userPrompt,
                cancellationToken);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new InvalidOperationException(
                $"LLM 分析超时（{llmOptions.TimeoutSeconds}s）。可在配置中提高 Llm:TimeoutSeconds，或换更快模型后重试。");
        }
        raw = TimelineEventExtraction.NormalizeLlmJson(raw);
        var events = TimelineEventExtraction.ParseEvents(raw);
        if (events.Count == 0)
            throw new InvalidOperationException("LLM 未从材料中抽出可用事件，请换材料或稍后重试。");

        var primarySource = url ?? $"topic:{Uri.EscapeDataString(topicText!)}";
        var sourceType = url is not null ? "media" : "other";
        var cap = url is not null ? 0.88 : 0.72;

        return TimelineEventExtraction.MaterializeCandidates(
            db,
            timelineId,
            primarySource,
            sourceType,
            ExtractionVersionTag,
            ["智能采集"],
            cap,
            events,
            new { mode = "analyze", url, topic = topicText });
    }

    private async Task<string> GatherCorpusAsync(
        string? url,
        string? topic,
        CancellationToken cancellationToken)
    {
        var sb = new StringBuilder();
        if (!string.IsNullOrWhiteSpace(topic))
            sb.AppendLine($"Topic: {topic}");

        if (url is not null)
        {
            try
            {
                var page = await browse.FetchPlainAsync(url, cancellationToken);
                sb.AppendLine($"Source URL: {url}");
                sb.AppendLine(page);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Analyze fetch failed for {Url}", url);
                sb.AppendLine($"Source URL fetch failed: {url}");
                sb.AppendLine(ex.Message);
            }
        }
        else if (topic is not null)
        {
            try
            {
                var hits = await browse.SearchAsync(topic, cancellationToken);
                sb.AppendLine($"Search query: {topic}");
                if (hits.Count == 0)
                {
                    // Short CJK topics alone are often < 40 chars; keep LLM path usable with low confidence.
                    sb.AppendLine("Search returned no hits; analyze using the topic label only (mark low confidence).");
                }
                else
                {
                    foreach (var hit in hits)
                        sb.AppendLine($"- {hit.Title} | {hit.Url}");

                    // Parallel + short per-page budget so slow sites don't eat the LLM timeout.
                    var pageFetches = hits.Take(2).Select(hit => FetchSearchHitAsync(hit, cancellationToken));
                    foreach (var chunk in await Task.WhenAll(pageFetches))
                        sb.Append(chunk);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Analyze search failed for {Topic}", topic);
                // Fall back to topic-only material so LLM can still attempt structured recall with low confidence.
                sb.AppendLine("Search unavailable; analyze using the topic label only (mark low confidence).");
                sb.AppendLine(ex.Message);
            }
        }

        var text = sb.ToString().Trim();
        // Multi-event extract is slower; keep corpus leaner than single-URL ingest.
        var cap = Math.Min(llmOptions.MaxContentChars, 8000);
        if (text.Length > cap)
            text = text[..cap];
        return text;
    }

    private async Task<string> FetchSearchHitAsync(WebSearchHit hit, CancellationToken cancellationToken)
    {
        try
        {
            using var pageCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            pageCts.CancelAfter(TimeSpan.FromSeconds(10));
            var page = await browse.FetchPlainAsync(hit.Url, pageCts.Token);
            var body = page.Length > 2500 ? page[..2500] : page;
            return $"\n### {hit.Title}\n{hit.Url}\n{body}\n";
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Analyze search-hit fetch failed for {Url}", hit.Url);
            return $"[fetch_failed] {hit.Url}: {ex.Message}\n";
        }
    }

    private static string BuildUserPrompt(string? url, string? topic, string corpus) =>
        $"""
        Analyze the following material and extract timeline milestone events.
        Primary URL: {(url ?? "(none)")}
        Topic: {(topic ?? "(none)")}

        Material:
        ---
        {corpus}
        ---

        Return ONLY the JSON object with an "events" array.
        """;
}
