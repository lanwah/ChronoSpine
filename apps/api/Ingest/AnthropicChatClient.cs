using System.Text;
using System.Text.Json;

namespace ChronoSpine.Api.Ingest;

/// <summary>Anthropic Messages API protocol.</summary>
public sealed class AnthropicChatClient(HttpClient http, LlmOptions options) : ILlmChatClient
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    public const string AnthropicVersion = "2023-06-01";

    public string ProviderName => "anthropic";
    public string ModelName => options.ResolvedModel;

    public async Task<string> CompleteJsonAsync(string systemPrompt, string userPrompt, CancellationToken cancellationToken)
    {
        var raw = await CompleteChatAsync(
            systemPrompt,
            [new LlmChatMessage("user", userPrompt)],
            cancellationToken,
            jsonObject: true);
        return ExtractJsonObject(raw);
    }

    public async Task<string> CompleteChatAsync(
        string systemPrompt,
        IReadOnlyList<LlmChatMessage> messages,
        CancellationToken cancellationToken,
        bool jsonObject = false)
    {
        var pairs = new List<(string Role, string Content)>();
        foreach (var m in messages)
        {
            var role = m.Role.Trim().ToLowerInvariant();
            if (role is "assistant")
                pairs.Add(("assistant", m.Content));
            else
                pairs.Add(("user", role is "user" ? m.Content : $"[context:{role}]\n{m.Content}"));
        }

        if (pairs.Count == 0)
            pairs.Add(("user", "(empty)"));

        pairs = MergeConsecutiveRoles(pairs);
        if (pairs[0].Role == "assistant")
            pairs.Insert(0, ("user", "(continue)"));

        var system = jsonObject
            ? systemPrompt + "\n\nReply with a single JSON object only (no markdown fences)."
            : systemPrompt;

        var apiMessages = pairs.Select(p => (object)new { role = p.Role, content = p.Content }).ToList();

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{options.ResolvedBaseUrl}/v1/messages");
        request.Headers.TryAddWithoutValidation("x-api-key", options.ApiKey);
        request.Headers.TryAddWithoutValidation("anthropic-version", AnthropicVersion);
        var body = new
        {
            model = options.ResolvedModel,
            max_tokens = jsonObject ? 4096 : 2048,
            temperature = jsonObject ? 0.2 : 0.4,
            system,
            messages = apiMessages,
        };
        request.Content = new StringContent(JsonSerializer.Serialize(body, JsonOpts), Encoding.UTF8, "application/json");

        using var response = await http.SendAsync(request, cancellationToken);
        var raw = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException($"Anthropic messages failed ({(int)response.StatusCode}): {Truncate(raw)}");

        using var doc = JsonDocument.Parse(raw);
        if (!doc.RootElement.TryGetProperty("content", out var contentArr) || contentArr.GetArrayLength() == 0)
            throw new InvalidOperationException("Anthropic messages returned empty content.");

        var text = new StringBuilder();
        foreach (var block in contentArr.EnumerateArray())
        {
            if (block.TryGetProperty("type", out var type) && type.GetString() == "text"
                && block.TryGetProperty("text", out var textEl))
            {
                text.Append(textEl.GetString());
            }
        }

        var result = text.ToString().Trim();
        if (string.IsNullOrWhiteSpace(result))
            throw new InvalidOperationException("Anthropic messages returned no text blocks.");
        return result;
    }

    /// <summary>Anthropic may wrap JSON in markdown fences; normalize to raw object text.</summary>
    internal static string ExtractJsonObject(string content)
    {
        var trimmed = content.Trim();
        if (trimmed.StartsWith("```", StringComparison.Ordinal))
        {
            var firstNl = trimmed.IndexOf('\n');
            var lastFence = trimmed.LastIndexOf("```", StringComparison.Ordinal);
            if (firstNl >= 0 && lastFence > firstNl)
                trimmed = trimmed[(firstNl + 1)..lastFence].Trim();
        }

        var start = trimmed.IndexOf('{');
        var end = trimmed.LastIndexOf('}');
        if (start >= 0 && end > start)
            return trimmed[start..(end + 1)];
        return trimmed;
    }

    private static List<(string Role, string Content)> MergeConsecutiveRoles(List<(string Role, string Content)> pairs)
    {
        var merged = new List<(string Role, string Content)>();
        foreach (var (role, content) in pairs)
        {
            if (merged.Count > 0 && merged[^1].Role == role)
                merged[^1] = (role, merged[^1].Content + "\n\n" + content);
            else
                merged.Add((role, content));
        }
        return merged;
    }

    private static string Truncate(string value) =>
        value.Length <= 400 ? value : value[..400] + "…";
}
