using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace ChronoSpine.Api.Ingest;

/// <summary>OpenAI Chat Completions compatible protocol (incl. many Chinese gateways).</summary>
public sealed class OpenAiChatClient(HttpClient http, LlmOptions options) : ILlmChatClient
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public string ProviderName => "openai";
    public string ModelName => options.ResolvedModel;

    public Task<string> CompleteJsonAsync(string systemPrompt, string userPrompt, CancellationToken cancellationToken) =>
        CompleteChatAsync(
            systemPrompt,
            [new LlmChatMessage("user", userPrompt)],
            cancellationToken,
            jsonObject: true);

    public async Task<string> CompleteChatAsync(
        string systemPrompt,
        IReadOnlyList<LlmChatMessage> messages,
        CancellationToken cancellationToken,
        bool jsonObject = false)
    {
        var apiMessages = new List<object> { new { role = "system", content = systemPrompt } };
        foreach (var m in messages)
        {
            var role = NormalizeRole(m.Role);
            apiMessages.Add(new { role, content = m.Content });
        }

        object body = jsonObject
            ? new
            {
                model = options.ResolvedModel,
                temperature = 0.2,
                response_format = new { type = "json_object" },
                messages = apiMessages,
            }
            : new
            {
                model = options.ResolvedModel,
                temperature = 0.4,
                messages = apiMessages,
            };

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{options.ResolvedBaseUrl}/chat/completions");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.ApiKey);
        request.Content = new StringContent(JsonSerializer.Serialize(body, JsonOpts), Encoding.UTF8, "application/json");

        using var response = await http.SendAsync(request, cancellationToken);
        var raw = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException($"OpenAI chat failed ({(int)response.StatusCode}): {Truncate(raw)}");

        using var doc = JsonDocument.Parse(raw);
        var content = doc.RootElement
            .GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString();
        if (string.IsNullOrWhiteSpace(content))
            throw new InvalidOperationException("OpenAI chat returned empty content.");
        return content;
    }

    private static string NormalizeRole(string role)
    {
        var r = role.Trim().ToLowerInvariant();
        return r is "assistant" or "system" ? r : "user";
    }

    private static string Truncate(string value) =>
        value.Length <= 400 ? value : value[..400] + "…";
}
