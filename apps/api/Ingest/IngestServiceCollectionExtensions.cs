namespace ChronoSpine.Api.Ingest;

public static class IngestServiceCollectionExtensions
{
    public static IServiceCollection AddChronoSpineIngest(this IServiceCollection services, IConfiguration configuration)
    {
        var llm = configuration.GetSection(LlmOptions.SectionName).Get<LlmOptions>() ?? new LlmOptions();
        services.AddSingleton(llm);

        services.AddHttpClient("ingest-page", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(20);
        });
        services.AddHttpClient("llm-api", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(Math.Clamp(llm.TimeoutSeconds, 10, 180));
        });
        services.AddHttpClient("bootstrap-discovery", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(20);
        });

        services.AddSingleton(sp =>
        {
            var factory = sp.GetRequiredService<IHttpClientFactory>();
            return new UrlIngestExtractor(factory.CreateClient("ingest-page"));
        });

        services.AddSingleton<WebBrowseClient>();

        if (llm.UseLlm)
        {
            services.AddSingleton<ILlmChatClient>(sp =>
            {
                var opts = sp.GetRequiredService<LlmOptions>();
                var http = sp.GetRequiredService<IHttpClientFactory>().CreateClient("llm-api");
                return opts.NormalizedProvider switch
                {
                    "anthropic" => new AnthropicChatClient(http, opts),
                    "openai" => new OpenAiChatClient(http, opts),
                    _ => throw new InvalidOperationException($"Unsupported Llm:Provider '{opts.Provider}'."),
                };
            });

            services.AddSingleton<IUrlIngestExtractor>(sp =>
            {
                var factory = sp.GetRequiredService<IHttpClientFactory>();
                return new LlmUrlIngestExtractor(
                    factory.CreateClient("ingest-page"),
                    sp.GetRequiredService<ILlmChatClient>(),
                    sp.GetRequiredService<LlmOptions>(),
                    sp.GetRequiredService<UrlIngestExtractor>(),
                    sp.GetRequiredService<ILogger<LlmUrlIngestExtractor>>());
            });
        }
        else
        {
            services.AddSingleton<IUrlIngestExtractor>(sp => sp.GetRequiredService<UrlIngestExtractor>());
        }

        services.AddSingleton(sp => new SessionIngestService(
            sp.GetRequiredService<LlmOptions>(),
            sp.GetService<ILlmChatClient>(),
            sp.GetRequiredService<WebBrowseClient>(),
            sp.GetRequiredService<ILogger<SessionIngestService>>()));

        services.AddSingleton(sp => new AnalyzeIngestService(
            sp.GetRequiredService<LlmOptions>(),
            sp.GetService<ILlmChatClient>(),
            sp.GetRequiredService<WebBrowseClient>(),
            sp.GetRequiredService<ILogger<AnalyzeIngestService>>()));

        services.AddHostedService<BootstrapIngestWorker>();
        return services;
    }

    public static string ResolveExtractionVersion(IUrlIngestExtractor extractor) =>
        extractor is LlmUrlIngestExtractor llm
            ? llm.ExtractionVersionTag
            : "todo-502-local-extractor-v1";
}
