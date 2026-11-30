namespace ChronoSpine.Api.Ingest;

public interface ILlmChatClient
{
    string ProviderName { get; }
    string ModelName { get; }

    /// <summary>Single-turn JSON completion (extraction).</summary>
    Task<string> CompleteJsonAsync(string systemPrompt, string userPrompt, CancellationToken cancellationToken);

    /// <summary>Multi-turn text (or JSON) chat. Roles: user | assistant | system (system mid-thread folded by callers if needed).</summary>
    Task<string> CompleteChatAsync(
        string systemPrompt,
        IReadOnlyList<LlmChatMessage> messages,
        CancellationToken cancellationToken,
        bool jsonObject = false);
}
