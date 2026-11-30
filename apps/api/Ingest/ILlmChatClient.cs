namespace ChronoSpine.Api.Ingest;

public interface ILlmChatClient
{
    string ProviderName { get; }
    string ModelName { get; }
    Task<string> CompleteJsonAsync(string systemPrompt, string userPrompt, CancellationToken cancellationToken);
}
