using ChronoSpine.Api.Data;
using ChronoSpine.Api.Ingest;

public class IngestDedupeTests
{
    [Fact]
    public void BuildFingerprint_normalizes_host_title_and_date()
    {
        var fp = IngestDedupe.BuildFingerprint(
            "https://WWW.Example.com/news/a",
            "  DeepSeek  V3  发布  ",
            new DateTime(2025, 1, 2, 15, 30, 0, DateTimeKind.Utc));

        Assert.Equal("www.example.com|deepseek v3 发布|2025-01-02", fp);
    }

    [Fact]
    public void TitleSimilarity_detects_overlapping_english_and_cjk()
    {
        Assert.True(IngestDedupe.TitleSimilarity("DeepSeek V3 Launch", "DeepSeek V3 Launch Update") >= IngestDedupe.SameTopicTitleThreshold);
        Assert.True(IngestDedupe.TitleSimilarity("深度求索发布新模型", "深度求索发布模型更新") >= IngestDedupe.SameTopicTitleThreshold);
        Assert.Equal(0, IngestDedupe.TitleSimilarity("Alpha", "Beta"));
    }

    [Fact]
    public void FindMatches_returns_exact_and_same_topic()
    {
        var candidate = new IngestCandidate
        {
            Id = "c1",
            TimelineId = "tl1",
            SourceUrl = "https://news.example.com/a",
            ProposedTitle = "DeepSeek V3 Launch",
            PublishedAtNormalized = new DateTime(2025, 1, 2, 0, 0, 0, DateTimeKind.Utc),
        };
        candidate.DedupeFingerprint = IngestDedupe.BuildFingerprint(
            candidate.SourceUrl,
            candidate.ProposedTitle,
            candidate.PublishedAtNormalized);

        var exactNode = new EventNode
        {
            Id = "n-exact",
            TimelineId = "tl1",
            Title = "DeepSeek V3 Launch",
            OccurredAt = new DateTime(2025, 1, 2, 8, 0, 0, DateTimeKind.Utc),
            EventSourceJson = """{"label":"src","url":"https://news.example.com/old"}""",
        };

        var sameTopicNode = new EventNode
        {
            Id = "n-similar",
            TimelineId = "tl1",
            Title = "DeepSeek V3 Launch Update",
            OccurredAt = new DateTime(2025, 1, 3, 0, 0, 0, DateTimeKind.Utc),
            EventSourceJson = """{"label":"src","url":"https://news.example.com/b"}""",
        };

        var matches = IngestDedupe.FindMatches(candidate, [exactNode, sameTopicNode], []);
        Assert.Contains(matches, m => m.Kind == IngestDedupe.KindExact && m.TargetId == "n-exact");
        Assert.Contains(matches, m => m.Kind == IngestDedupe.KindSameTopic && m.TargetId == "n-similar");
    }
}
