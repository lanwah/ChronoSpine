using System.Text;
using System.Text.Json;
using ChronoSpine.Api.Data;

namespace ChronoSpine.Api.Ingest;

public sealed class SessionIngestService(
    LlmOptions llmOptions,
    ILlmChatClient? llm,
    WebBrowseClient browse,
    ILogger<SessionIngestService> logger)
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    public const double SessionConfidenceCap = 0.75;
    public const double SessionConfidenceCapWithUrl = 0.85;
    private const int MaxToolRounds = 3;

    private const string ChatSystemPrompt = """
        You are ChronoSpine's timeline research assistant.
        Primary goal: accumulate extractable timeline NODE DRAFTS (dated milestones) for later 「生成候选」.
        The user does not need raw web search dumps — only structured node material they can confirm.

        Tools (internal only). When you need external facts, reply with ONLY one JSON object (no markdown):
        {"tool":"search","query":"..."}
        {"tool":"fetch_urls","urls":["https://..."]}

        After tool results: reply in natural language (Chinese if the user writes Chinese).
        Synthesize into a chronological list of candidate nodes. Each item should include:
        - date or approximate date
        - title (short event name)
        - one-line summary
        - source URL when known
        - uncertainty note when unsure
        NEVER paste raw search hit lists, result-title dumps, or long page excerpts to the user.
        Prefer calling tools once, then drafting nodes; only re-search if a critical date/fact is still missing.
        Continue the dialogue: invite corrections, deeper periods, or missing milestones.
        Do not invent precise dates you cannot support from tools or the conversation.
        """;

    private const string SynthesizeAfterToolsHint = """
        [internal] Tool results are above. Reply to the user with structured timeline node drafts only.
        Do not call tools unless one critical fact is still missing and one more search/fetch would clearly help.
        Do not list raw search hits or paste page dumps.
        """;

    private const string ForceSynthesizeHint = """
        [internal] Tool budget exhausted. Using only information already gathered, write structured timeline node drafts for the user.
        Do not call tools. Do not dump raw search results.
        """;

    public bool LlmAvailable => llm is not null && llmOptions.UseLlm;

    public string ExtractionVersionTag =>
        llm is null
            ? "session-local-unavailable"
            : $"session-llm-{llm.ProviderName}-{llm.ModelName}-v1";

    public async Task AppendUserAndReplyAsync(
        IngestSession session,
        string userContent,
        CancellationToken cancellationToken)
    {
        if (!LlmAvailable || llm is null)
            throw new InvalidOperationException("Session ingest requires Llm:Provider OpenAI or Anthropic with ApiKey.");

        var messages = ReadMessages(session.MessagesJson);
        var userMsg = NewMessage("user", userContent.Trim());
        messages.Add(userMsg);

        foreach (var url in browse.ExtractUrls(userContent))
        {
            var toolNote = await SafeFetchNoteAsync(url, cancellationToken);
            messages.Add(NewMessage("tool", toolNote));
        }

        for (var round = 0; round < MaxToolRounds; round++)
        {
            var apiMessages = BuildApiMessages(messages, nudgeSynthesize: LastRoleIsTool(messages));
            var reply = await llm.CompleteChatAsync(ChatSystemPrompt, apiMessages, cancellationToken);
            if (TryParseToolRequest(reply, out var tool, out var query, out var urls))
            {
                var note = await ExecuteToolAsync(tool, query, urls, cancellationToken);
                messages.Add(NewMessage("tool", note));
                continue;
            }

            messages.Add(NewMessage("assistant", reply.Trim()));
            Persist(session, messages);
            return;
        }

        // Tool budget used up: one forced synthesis pass (hint not persisted).
        var finalApi = BuildApiMessages(messages, nudgeSynthesize: true, forceBudgetExhausted: true);
        var finalReply = await llm.CompleteChatAsync(ChatSystemPrompt, finalApi, cancellationToken);
        if (TryParseToolRequest(finalReply, out _, out _, out _))
        {
            messages.Add(NewMessage(
                "assistant",
                "本轮联网次数已用尽。请根据上文已整理的节点草稿继续追问纠偏，或点「生成候选」。"));
        }
        else
        {
            messages.Add(NewMessage("assistant", finalReply.Trim()));
        }

        Persist(session, messages);
    }

    private static void Persist(IngestSession session, List<SessionMessageDto> messages)
    {
        session.MessagesJson = JsonSerializer.Serialize(messages, JsonOpts);
        session.UpdatedAt = DateTime.UtcNow;
    }

    private static bool LastRoleIsTool(IReadOnlyList<SessionMessageDto> messages) =>
        messages.Count > 0
        && messages[^1].Role.Equals("tool", StringComparison.OrdinalIgnoreCase);

    private static List<LlmChatMessage> BuildApiMessages(
        IReadOnlyList<SessionMessageDto> messages,
        bool nudgeSynthesize,
        bool forceBudgetExhausted = false)
    {
        var apiMessages = ToApiMessages(messages);
        if (forceBudgetExhausted)
            apiMessages.Add(new LlmChatMessage("user", ForceSynthesizeHint));
        else if (nudgeSynthesize)
            apiMessages.Add(new LlmChatMessage("user", SynthesizeAfterToolsHint));
        return apiMessages;
    }

    public async Task<List<IngestCandidate>> ExtractCandidatesAsync(
        IngestSession session,
        ChronoSpineDbContext db,
        CancellationToken cancellationToken)
    {
        if (!LlmAvailable || llm is null)
            throw new InvalidOperationException("Session extract requires Llm:Provider OpenAI or Anthropic with ApiKey.");

        var messages = ReadMessages(session.MessagesJson);
        if (messages.Count == 0)
            throw new InvalidOperationException("session has no messages to extract");

        var transcript = FormatTranscript(session, messages);
        var raw = await llm.CompleteJsonAsync(
            TimelineEventExtraction.MultiEventSystemPrompt,
            transcript,
            cancellationToken);
        raw = TimelineEventExtraction.NormalizeLlmJson(raw);
        var events = TimelineEventExtraction.ParseEvents(raw);
        var sourceUrl = $"session:{session.Id}";
        var hasHttpEvidence = events.Any(ev =>
            ev.Evidence.Any(e =>
                !string.IsNullOrWhiteSpace(e.Url)
                && e.Url.StartsWith("http", StringComparison.OrdinalIgnoreCase)));
        var cap = hasHttpEvidence ? SessionConfidenceCapWithUrl : SessionConfidenceCap;
        var created = TimelineEventExtraction.MaterializeCandidates(
            db,
            session.TimelineId,
            sourceUrl,
            "session",
            ExtractionVersionTag,
            ["会话采集"],
            cap,
            events,
            new { sessionId = session.Id });
        session.UpdatedAt = DateTime.UtcNow;
        return created;
    }

    private async Task<string> SafeFetchNoteAsync(string url, CancellationToken cancellationToken)
    {
        try
        {
            var plain = await browse.FetchPlainAsync(url, cancellationToken);
            return $"[fetch_ok] {url}\n{Truncate(plain, 4000)}";
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Session fetch failed for {Url}", url);
            return $"[fetch_failed] {url}\n{ex.Message}";
        }
    }

    private async Task<string> ExecuteToolAsync(
        string tool,
        string? query,
        IReadOnlyList<string>? urls,
        CancellationToken cancellationToken)
    {
        if (string.Equals(tool, "search", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(query))
                return "[search_failed] empty query";
            try
            {
                var hits = await browse.SearchAsync(query, cancellationToken);
                if (hits.Count == 0)
                    return $"[search_empty] query={query}";

                var sb = new StringBuilder();
                sb.AppendLine($"[search_ok] query={query}");
                foreach (var hit in hits)
                    sb.AppendLine($"- {hit.Title} | {hit.Url}");

                // Auto-fetch top 2 result pages for substance.
                foreach (var hit in hits.Take(2))
                {
                    sb.AppendLine();
                    sb.AppendLine(await SafeFetchNoteAsync(hit.Url, cancellationToken));
                }

                return sb.ToString();
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Session search failed for {Query}", query);
                return $"[search_failed] query={query}\n{ex.Message}";
            }
        }

        if (string.Equals(tool, "fetch_urls", StringComparison.OrdinalIgnoreCase))
        {
            var list = (urls ?? []).Where(u => Uri.TryCreate(u, UriKind.Absolute, out _)).Take(3).ToList();
            if (list.Count == 0) return "[fetch_failed] no valid urls";
            var sb = new StringBuilder();
            foreach (var url in list)
            {
                if (sb.Length > 0) sb.AppendLine();
                sb.AppendLine(await SafeFetchNoteAsync(url, cancellationToken));
            }
            return sb.ToString();
        }

        return $"[tool_unknown] {tool}";
    }

    private static bool TryParseToolRequest(
        string reply,
        out string tool,
        out string? query,
        out List<string>? urls)
    {
        tool = "";
        query = null;
        urls = null;
        var json = AnthropicChatClient.ExtractJsonObject(reply.Trim());
        if (!json.StartsWith('{')) return false;
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (!root.TryGetProperty("tool", out var toolEl)) return false;
            tool = toolEl.GetString()?.Trim() ?? "";
            if (tool.Length == 0) return false;
            if (root.TryGetProperty("query", out var q))
                query = q.GetString();
            if (root.TryGetProperty("urls", out var arr) && arr.ValueKind == JsonValueKind.Array)
            {
                urls = [];
                foreach (var item in arr.EnumerateArray())
                {
                    var u = item.GetString();
                    if (!string.IsNullOrWhiteSpace(u)) urls.Add(u.Trim());
                }
            }
            return tool is "search" or "fetch_urls";
        }
        catch
        {
            return false;
        }
    }

    private static List<SessionMessageDto> ReadMessages(string json) =>
        JsonSerializer.Deserialize<List<SessionMessageDto>>(json, JsonOpts) ?? [];

    private static SessionMessageDto NewMessage(string role, string content) => new(
        Guid.NewGuid().ToString("N"),
        role,
        content,
        DateTime.UtcNow);

    private static List<LlmChatMessage> ToApiMessages(IReadOnlyList<SessionMessageDto> messages)
    {
        var list = new List<LlmChatMessage>();
        foreach (var m in messages)
        {
            var role = m.Role.ToLowerInvariant() switch
            {
                "assistant" => "assistant",
                "tool" => "user",
                "system" => "user",
                _ => "user",
            };
            var content = m.Role.Equals("tool", StringComparison.OrdinalIgnoreCase)
                ? $"[tool_result]\n{m.Content}"
                : m.Content;
            list.Add(new LlmChatMessage(role, content));
        }
        return list;
    }

    private static string FormatTranscript(IngestSession session, IReadOnlyList<SessionMessageDto> messages)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"SessionId: {session.Id}");
        if (!string.IsNullOrWhiteSpace(session.Topic))
            sb.AppendLine($"Topic: {session.Topic}");
        sb.AppendLine("Transcript:");
        foreach (var m in messages)
        {
            sb.AppendLine($"--- message:{m.Id} role={m.Role} ---");
            sb.AppendLine(m.Content);
        }
        return sb.ToString();
    }

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max] + "…";
}

public sealed record SessionMessageDto(string Id, string Role, string Content, DateTime CreatedAt);
