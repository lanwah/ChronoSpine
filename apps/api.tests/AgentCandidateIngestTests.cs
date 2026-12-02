using ChronoSpine.Api.Data;
using ChronoSpine.Api.Ingest;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

public class AgentCandidateIngestTests
{
    [Fact]
    public void Materialize_batch_caps_confidence_and_builds_agent_uri()
    {
        using var db = CreateDb();
        var created = AgentCandidateIngest.Materialize(
            db,
            "tl-1",
            new AgentProvenanceInput("Cursor", "composer", "http", "run-1", null),
            [
                new AgentEventInput(
                    "完成 A 轮融资",
                    "摘要",
                    null,
                    "2024-01",
                    new DateTime(2024, 1, 15, 0, 0, 0, DateTimeKind.Utc),
                    0.99,
                    ["funding"],
                    "https://example.com/press/a",
                    [new IngestEvidenceDto("摘录 A", "para:1", "https://example.com/press/a")]),
                new AgentEventInput(
                    "产品公开上线",
                    "对话确认",
                    null,
                    "2023 年中",
                    null,
                    0.55,
                    null,
                    null,
                    [new IngestEvidenceDto("用户确认约 2023 年中上线", "agent:claim", null)]),
            ]);

        Assert.Equal(2, created.Count);
        Assert.All(created, c => Assert.Equal(AgentCandidateIngest.SourceType, c.SourceType));
        Assert.All(created, c => Assert.Equal(AgentCandidateIngest.ExtractionVersion, c.ExtractionVersion));
        Assert.Equal(AgentCandidateIngest.ConfidenceCap, created[0].Confidence);
        Assert.Equal(0.55, created[1].Confidence);
        Assert.Equal("https://example.com/press/a", created[0].SourceUrl);
        Assert.Equal("agent://cursor/run-1", created[1].SourceUrl);
        Assert.Contains("\"producer\":\"cursor\"", created[0].PayloadJson);
        // Dated event before undated; CreatedAt staggered chronologically.
        Assert.Equal("完成 A 轮融资", created[0].ProposedTitle);
        Assert.Equal("产品公开上线", created[1].ProposedTitle);
        Assert.True(created[0].CreatedAt < created[1].CreatedAt);
    }

    [Fact]
    public void Materialize_reorders_events_earliest_first()
    {
        using var db = CreateDb();
        var created = AgentCandidateIngest.Materialize(
            db,
            "tl-1",
            new AgentProvenanceInput("cursor", null, null, "run-order", null),
            [
                new AgentEventInput(
                    "较晚事件",
                    null,
                    null,
                    "2025",
                    new DateTime(2025, 6, 1, 0, 0, 0, DateTimeKind.Utc),
                    0.7,
                    null,
                    "https://example.com/late",
                    [new IngestEvidenceDto("late", "p:1", "https://example.com/late")]),
                new AgentEventInput(
                    "较早事件",
                    null,
                    null,
                    "2020",
                    new DateTime(2020, 3, 1, 0, 0, 0, DateTimeKind.Utc),
                    0.7,
                    null,
                    "https://example.com/early",
                    [new IngestEvidenceDto("early", "p:1", "https://example.com/early")]),
            ]);

        Assert.Equal(["较早事件", "较晚事件"], created.Select(c => c.ProposedTitle).ToArray());
        Assert.True(created[0].CreatedAt < created[1].CreatedAt);
    }

    [Fact]
    public void Materialize_rejects_missing_evidence()
    {
        using var db = CreateDb();
        var ex = Assert.Throws<InvalidOperationException>(() =>
            AgentCandidateIngest.Materialize(
                db,
                "tl-1",
                new AgentProvenanceInput("script", null, null, null, null),
                [
                    new AgentEventInput(
                        "无证据事件",
                        null,
                        null,
                        null,
                        null,
                        0.7,
                        null,
                        null,
                        [new IngestEvidenceDto("   ", null, null)]),
                ]));

        Assert.Contains("evidenceSnippets", ex.Message);
        Assert.Empty(db.IngestCandidates.Local);
    }

    [Fact]
    public void BuildEventSource_prefers_https_evidence_over_agent_uri()
    {
        var candidate = new IngestCandidate
        {
            SourceUrl = "agent://cursor/run-1",
            SourceType = "agent",
            ProposedTitle = "里程碑标题足够长用于展示",
            PublishedAtNormalized = new DateTime(2024, 2, 1, 0, 0, 0, DateTimeKind.Utc),
            PayloadJson = """{"provenance":{"producer":"cursor","tool":"http"}}""",
        };
        var source = AgentCandidateIngest.BuildEventSource(
            candidate,
            [new IngestEvidenceDto("证据", "agent:claim", "https://news.example.com/x")]);

        Assert.Equal("里程碑标题足够长用于展示", source.Label);
        Assert.Equal("cursor", source.Publisher);
        Assert.Equal("https://news.example.com/x", source.Url);
        Assert.Equal(candidate.PublishedAtNormalized, source.OccurredAt);
    }

    static ChronoSpineDbContext CreateDb()
    {
        var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<ChronoSpineDbContext>()
            .UseSqlite(conn)
            .Options;
        var db = new ChronoSpineDbContext(options);
        db.Database.EnsureCreated();
        return db;
    }
}
