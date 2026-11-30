namespace ChronoSpine.Api.Ingest;

/// <summary>
/// LLM extraction settings. Provider selects wire protocol: OpenAI or Anthropic.
/// </summary>
public sealed class LlmOptions
{
    public const string SectionName = "Llm";

    /// <summary>OpenAI | Anthropic | Local</summary>
    public string Provider { get; set; } = "Local";

    public string? ApiKey { get; set; }

    /// <summary>
    /// OpenAI default: https://api.openai.com/v1
    /// Anthropic default: https://api.anthropic.com
    /// </summary>
    public string? BaseUrl { get; set; }

    public string? Model { get; set; }

    public int TimeoutSeconds { get; set; } = 120;

    public int MaxContentChars { get; set; } = 12000;

    public bool FallbackToLocalOnError { get; set; } = true;

    public string NormalizedProvider =>
        string.IsNullOrWhiteSpace(Provider) ? "local" : Provider.Trim().ToLowerInvariant();

    public bool UseLlm =>
        NormalizedProvider is "openai" or "anthropic"
        && !string.IsNullOrWhiteSpace(ApiKey)
        && !string.IsNullOrWhiteSpace(ResolvedModel);

    public string ResolvedBaseUrl =>
        !string.IsNullOrWhiteSpace(BaseUrl)
            ? BaseUrl.Trim().TrimEnd('/')
            : NormalizedProvider switch
            {
                "anthropic" => "https://api.anthropic.com",
                _ => "https://api.openai.com/v1",
            };

    public string ResolvedModel =>
        !string.IsNullOrWhiteSpace(Model)
            ? Model.Trim()
            : NormalizedProvider switch
            {
                "anthropic" => "claude-sonnet-4-5",
                "openai" => "gpt-4o-mini",
                _ => "",
            };
}
