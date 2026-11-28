using ChronoSpine.Api.Data;
using System.Security.Cryptography;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ChronoSpineDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("ChronoSpine")));

builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ChronoSpineDbContext>();
    await db.Database.MigrateAsync();
}

app.UseCors();

app.MapGet("/health", () => Results.Ok(HealthResponse.Healthy));
app.MapGet("/api/health", () => Results.Ok(HealthResponse.Healthy));

app.MapPost("/api/seed", async (ChronoSpineDbContext db) =>
{
    if (await db.Timelines.AnyAsync(x => x.Id == "tl-deepseek-demo"))
        return Results.Ok(new { seeded = false, id = "tl-deepseek-demo" });

    var root = Directory.GetCurrentDirectory();
    while (!File.Exists(Path.Combine(root, "design", "model", "sample-timeline.json")))
    {
        var parent = Directory.GetParent(root)?.FullName;
        if (parent is null || parent == root) break;
        root = parent;
    }
    var path = Path.Combine(root, "design", "model", "sample-timeline.json");
    if (!File.Exists(path)) return Results.Problem("Sample file was not found.", statusCode: 500);

    var seed = JsonSerializer.Deserialize<SeedDocument>(
        await File.ReadAllTextAsync(path),
        new JsonSerializerOptions(JsonSerializerDefaults.Web))!;

    var now = DateTime.UtcNow;
    var coverFrom = seed.Timeline.CoverGradient is { Length: > 0 } ? seed.Timeline.CoverGradient[0] : "#0d9488";
    var coverTo = seed.Timeline.CoverGradient is { Length: > 1 } ? seed.Timeline.CoverGradient[1] : "#1e3a5f";
    var timeline = new Timeline
    {
        Id = seed.Timeline.Id,
        Title = seed.Timeline.Title,
        Summary = seed.Timeline.Summary,
        CoverFrom = coverFrom,
        CoverTo = coverTo,
        RangeStart = ParseDateOnly(seed.Timeline.RangeStart),
        RangeEnd = ParseDateOnly(seed.Timeline.RangeEnd),
        CreatedAt = now,
        UpdatedAt = now,
    };
    timeline.Phases = seed.Phases.Select(x => new TimelinePhase
    {
        Id = x.Id,
        TimelineId = timeline.Id,
        Name = x.Name,
        SortOrder = x.SortOrder,
        ColorToken = x.ColorToken,
    }).ToList();
    timeline.Nodes = seed.Nodes.Select(x => new EventNode
    {
        Id = x.Id,
        TimelineId = timeline.Id,
        PhaseId = x.PhaseId,
        OccurredAt = x.OccurredAt,
        SameDayOrder = x.SameDayOrder,
        Title = x.Title,
        Summary = x.Summary,
        Description = x.Description,
        Importance = x.Importance,
        TagsJson = JsonSerializer.Serialize(x.Tags),
        EventSourceJson = x.EventSource is null ? null : JsonSerializer.Serialize(x.EventSource),
        SameTopicJson = JsonSerializer.Serialize(x.SameTopicEvents),
        Progress = x.Progress.Select((p, i) => new ProgressItem
        {
            Id = p.Id,
            OccurredAt = p.OccurredAt,
            SortOrder = i,
            Title = p.Title,
            Summary = p.Summary,
            EventSourceJson = p.EventSource is null ? null : JsonSerializer.Serialize(p.EventSource),
            SameTopicJson = JsonSerializer.Serialize(p.SameTopicEvents),
        }).ToList(),
    }).ToList();

    db.Timelines.Add(timeline);
    await db.SaveChangesAsync();
    return Results.Created($"/api/timelines/{timeline.Id}", new { seeded = true, id = timeline.Id });
});

app.MapGet("/api/timelines", async (ChronoSpineDbContext db) =>
{
    var rows = await db.Timelines
        .OrderByDescending(x => x.UpdatedAt)
        .Select(x => new
        {
            x.Id,
            x.Title,
            x.Summary,
            x.CoverFrom,
            x.CoverTo,
            x.RangeStart,
            x.RangeEnd,
            x.CreatedAt,
            x.UpdatedAt,
            NodeCount = x.Nodes.Count,
        })
        .ToListAsync();
    return Results.Ok(rows);
});

app.MapPost("/api/timelines", async (TimelineInput input, ChronoSpineDbContext db) =>
{
    if (string.IsNullOrWhiteSpace(input.Title))
        return Results.BadRequest(new { error = "title is required" });

    var now = DateTime.UtcNow;
    var timeline = ApplyTimelineMeta(new Timeline { CreatedAt = now, UpdatedAt = now }, input);
    db.Timelines.Add(timeline);
    await db.SaveChangesAsync();
    return Results.Created($"/api/timelines/{timeline.Id}", ToTimelineListDto(timeline, 0));
});

app.MapPut("/api/timelines/{id}", async (string id, TimelineInput input, ChronoSpineDbContext db) =>
{
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == id);
    if (timeline is null) return Results.NotFound();
    if (string.IsNullOrWhiteSpace(input.Title))
        return Results.BadRequest(new { error = "title is required" });

    ApplyTimelineMeta(timeline, input);
    timeline.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    var nodeCount = await db.Nodes.CountAsync(x => x.TimelineId == id);
    return Results.Ok(ToTimelineListDto(timeline, nodeCount));
});

app.MapDelete("/api/timelines/{id}", async (string id, ChronoSpineDbContext db) =>
{
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == id);
    if (timeline is null) return Results.NotFound();
    db.Timelines.Remove(timeline);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

app.MapGet("/api/timelines/{id}", async (string id, ChronoSpineDbContext db) =>
{
    var t = await LoadTimelineAggregateAsync(db, id);
    return t is null ? Results.NotFound() : Results.Ok(ToTimelineDto(t));
});

app.MapGet("/api/timelines/{id}/share", async (string id, ChronoSpineDbContext db) =>
{
    if (!await db.Timelines.AnyAsync(x => x.Id == id)) return Results.NotFound();
    var link = await db.ShareLinks.SingleOrDefaultAsync(x => x.TimelineId == id);
    return link is null ? Results.NotFound() : Results.Ok(ToShareDto(link));
});

app.MapPost("/api/timelines/{id}/share", async (string id, ChronoSpineDbContext db) =>
{
    if (!await db.Timelines.AnyAsync(x => x.Id == id)) return Results.NotFound();

    var existing = await db.ShareLinks.SingleOrDefaultAsync(x => x.TimelineId == id);
    if (existing is not null) db.ShareLinks.Remove(existing);

    var link = new ShareLink
    {
        TimelineId = id,
        Token = NewShareToken(),
        ReadOnly = true,
        ExpiresAt = null,
        CreatedAt = DateTime.UtcNow,
    };
    db.ShareLinks.Add(link);
    await db.SaveChangesAsync();
    return Results.Ok(ToShareDto(link));
});

app.MapDelete("/api/timelines/{id}/share", async (string id, ChronoSpineDbContext db) =>
{
    var link = await db.ShareLinks.SingleOrDefaultAsync(x => x.TimelineId == id);
    if (link is null) return Results.NotFound();
    db.ShareLinks.Remove(link);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

app.MapGet("/api/share/{token}", async (string token, ChronoSpineDbContext db) =>
{
    var link = await db.ShareLinks.SingleOrDefaultAsync(x => x.Token == token);
    if (link is null) return Results.NotFound();
    if (link.ExpiresAt is not null && link.ExpiresAt <= DateTime.UtcNow) return Results.NotFound();

    var t = await LoadTimelineAggregateAsync(db, link.TimelineId);
    return t is null ? Results.NotFound() : Results.Ok(ToTimelineDto(t));
});

app.MapGet("/api/timelines/{id}/nodes", async (
    string id,
    string? keyword,
    string? tag,
    string? phaseId,
    DateTime? from,
    DateTime? to,
    ChronoSpineDbContext db) =>
{
    if (!await db.Timelines.AnyAsync(x => x.Id == id)) return Results.NotFound();

    var q = db.Nodes.Include(x => x.Progress).Where(x => x.TimelineId == id);
    if (!string.IsNullOrWhiteSpace(phaseId)) q = q.Where(x => x.PhaseId == phaseId);
    if (from is not null) q = q.Where(x => x.OccurredAt >= from);
    if (to is not null) q = q.Where(x => x.OccurredAt <= to);

    var list = await q.OrderBy(x => x.OccurredAt).ThenBy(x => x.SameDayOrder).ToListAsync();
    IEnumerable<EventNode> filtered = list;

    if (!string.IsNullOrWhiteSpace(keyword))
    {
        var kw = keyword.Trim().ToLowerInvariant();
        filtered = filtered.Where(n =>
        {
            var tags = Read<string[]>(n.TagsJson) ?? [];
            return n.Title.ToLowerInvariant().Contains(kw)
                || (n.Summary ?? "").ToLowerInvariant().Contains(kw)
                || tags.Any(t => t.ToLowerInvariant().Contains(kw));
        });
    }

    if (!string.IsNullOrWhiteSpace(tag))
    {
        var wanted = tag.Trim();
        filtered = filtered.Where(n =>
        {
            var tags = Read<string[]>(n.TagsJson) ?? [];
            return tags.Any(t => string.Equals(t, wanted, StringComparison.OrdinalIgnoreCase));
        });
    }

    return Results.Ok(filtered.Select(ToNodeDto));
});

app.MapPost("/api/timelines/{timelineId}/nodes", async (string timelineId, NodeInput input, ChronoSpineDbContext db) =>
{
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == timelineId);
    if (timeline is null) return Results.NotFound();
    var node = ApplyNode(new EventNode { TimelineId = timelineId }, input);
    db.Nodes.Add(node);
    timeline.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Created($"/api/nodes/{node.Id}", ToNodeDto(node));
});

app.MapPut("/api/nodes/{id}", async (string id, NodeInput input, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.Include(x => x.Progress).SingleOrDefaultAsync(x => x.Id == id);
    if (node is null) return Results.NotFound();
    ApplyNode(node, input);
    await TouchTimelineAsync(db, node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Ok(ToNodeDto(node));
});

app.MapDelete("/api/nodes/{id}", async (string id, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.FindAsync(id);
    if (node is null) return Results.NotFound();
    var timelineId = node.TimelineId;
    db.Nodes.Remove(node);
    await TouchTimelineAsync(db, timelineId);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

app.MapPost("/api/nodes/{id}/reorder", async (string id, ReorderInput input, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.SingleOrDefaultAsync(x => x.Id == id);
    if (node is null) return Results.NotFound();
    var day = node.OccurredAt.Date;
    var peers = await db.Nodes
        .Where(x => x.TimelineId == node.TimelineId && x.OccurredAt.Date == day)
        .OrderBy(x => x.SameDayOrder).ThenBy(x => x.Id)
        .ToListAsync();
    var index = peers.FindIndex(x => x.Id == id);
    if (index < 0) return Results.NotFound();
    var target = input.Direction.Equals("up", StringComparison.OrdinalIgnoreCase) ? index - 1
        : input.Direction.Equals("down", StringComparison.OrdinalIgnoreCase) ? index + 1
        : -1;
    if (target < 0 || target >= peers.Count) return Results.Ok(ToNodeDto(node));
    (peers[index].SameDayOrder, peers[target].SameDayOrder) = (peers[target].SameDayOrder, peers[index].SameDayOrder);
    await TouchTimelineAsync(db, node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Ok(ToNodeDto(peers[index]));
});

app.MapPost("/api/nodes/{nodeId}/progress", async (string nodeId, ProgressInput input, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.SingleOrDefaultAsync(x => x.Id == nodeId);
    if (node is null) return Results.NotFound();
    var p = ApplyProgress(new ProgressItem { NodeId = nodeId }, input);
    db.ProgressItems.Add(p);
    await TouchTimelineAsync(db, node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Created($"/api/progress/{p.Id}", ToProgressDto(p));
});

app.MapPut("/api/progress/{id}", async (string id, ProgressInput input, ChronoSpineDbContext db) =>
{
    var p = await db.ProgressItems.Include(x => x.Node).SingleOrDefaultAsync(x => x.Id == id);
    if (p is null) return Results.NotFound();
    ApplyProgress(p, input);
    await TouchTimelineAsync(db, p.Node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Ok(ToProgressDto(p));
});

app.MapDelete("/api/progress/{id}", async (string id, ChronoSpineDbContext db) =>
{
    var p = await db.ProgressItems.Include(x => x.Node).SingleOrDefaultAsync(x => x.Id == id);
    if (p is null) return Results.NotFound();
    var timelineId = p.Node.TimelineId;
    db.ProgressItems.Remove(p);
    await TouchTimelineAsync(db, timelineId);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// Authentication belongs to a later phase. Add authentication middleware here when it is designed.

app.Run();

static async Task TouchTimelineAsync(ChronoSpineDbContext db, string timelineId)
{
    var timeline = await db.Timelines.FindAsync(timelineId);
    if (timeline is not null) timeline.UpdatedAt = DateTime.UtcNow;
}

static Task<Timeline?> LoadTimelineAggregateAsync(ChronoSpineDbContext db, string id) =>
    db.Timelines
        .Include(x => x.Phases)
        .Include(x => x.Nodes)
        .ThenInclude(x => x.Progress)
        .SingleOrDefaultAsync(x => x.Id == id);

static string NewShareToken()
{
    Span<byte> bytes = stackalloc byte[24];
    RandomNumberGenerator.Fill(bytes);
    return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

static object ToShareDto(ShareLink link) => new
{
    link.Token,
    urlPath = $"/s/{link.Token}",
    link.ReadOnly,
    link.ExpiresAt,
    link.CreatedAt,
};

static Timeline ApplyTimelineMeta(Timeline t, TimelineInput x)
{
    t.Title = x.Title.Trim();
    t.Summary = string.IsNullOrWhiteSpace(x.Summary) ? null : x.Summary.Trim();
    t.CoverFrom = string.IsNullOrWhiteSpace(x.CoverFrom) ? "#0d9488" : x.CoverFrom.Trim();
    t.CoverTo = string.IsNullOrWhiteSpace(x.CoverTo) ? "#1e3a5f" : x.CoverTo.Trim();
    t.RangeStart = x.RangeStart;
    t.RangeEnd = x.RangeEnd;
    return t;
}

static EventNode ApplyNode(EventNode n, NodeInput x)
{
    n.PhaseId = x.PhaseId;
    n.OccurredAt = x.OccurredAt;
    n.SameDayOrder = x.SameDayOrder;
    n.Title = x.Title;
    n.Summary = x.Summary;
    n.Description = x.Description;
    n.Importance = string.IsNullOrWhiteSpace(x.Importance) ? "normal" : x.Importance;
    n.TagsJson = JsonSerializer.Serialize(x.Tags ?? []);
    n.EventSourceJson = x.EventSource is null ? null : JsonSerializer.Serialize(x.EventSource);
    n.SameTopicJson = JsonSerializer.Serialize(x.SameTopicEvents ?? []);
    return n;
}

static ProgressItem ApplyProgress(ProgressItem p, ProgressInput x)
{
    p.OccurredAt = x.OccurredAt;
    p.SortOrder = x.SortOrder;
    p.Title = x.Title;
    p.Summary = x.Summary;
    p.EventSourceJson = x.EventSource is null ? null : JsonSerializer.Serialize(x.EventSource);
    p.SameTopicJson = JsonSerializer.Serialize(x.SameTopicEvents ?? []);
    return p;
}

static DateOnly? ParseDateOnly(string? value) =>
    string.IsNullOrWhiteSpace(value) ? null : DateOnly.Parse(value);

static object ToTimelineListDto(Timeline t, int nodeCount) => new
{
    t.Id,
    t.Title,
    t.Summary,
    t.CoverFrom,
    t.CoverTo,
    t.RangeStart,
    t.RangeEnd,
    t.CreatedAt,
    t.UpdatedAt,
    nodeCount,
};

static object ToTimelineDto(Timeline t) => new
{
    t.Id,
    t.Title,
    t.Summary,
    t.CoverFrom,
    t.CoverTo,
    t.RangeStart,
    t.RangeEnd,
    t.CreatedAt,
    t.UpdatedAt,
    phases = t.Phases.OrderBy(x => x.SortOrder).Select(x => new { x.Id, x.Name, x.SortOrder, x.ColorToken }),
    nodes = t.Nodes.OrderBy(x => x.OccurredAt).ThenBy(x => x.SameDayOrder).Select(ToNodeDto),
};

static object ToNodeDto(EventNode n) => new
{
    n.Id,
    n.TimelineId,
    n.PhaseId,
    n.OccurredAt,
    n.SameDayOrder,
    n.Title,
    n.Summary,
    n.Description,
    n.Importance,
    tags = JsonSerializer.Deserialize<string[]>(n.TagsJson) ?? [],
    eventSource = Read<SourceRef>(n.EventSourceJson),
    sameTopicEvents = Read<List<SourceRef>>(n.SameTopicJson) ?? [],
    progress = n.Progress.OrderBy(x => x.OccurredAt).Select(ToProgressDto),
};

static object ToProgressDto(ProgressItem p) => new
{
    p.Id,
    p.NodeId,
    p.OccurredAt,
    p.SortOrder,
    p.Title,
    p.Summary,
    eventSource = Read<SourceRef>(p.EventSourceJson),
    sameTopicEvents = Read<List<SourceRef>>(p.SameTopicJson) ?? [],
};

static T? Read<T>(string? json) =>
    string.IsNullOrEmpty(json) ? default : JsonSerializer.Deserialize<T>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web));

public sealed record HealthResponse(bool Ok, string Service)
{
    public static readonly HealthResponse Healthy = new(true, "chronospine-api");
}

public partial class Program;

public sealed record SourceRef(string Label, string? Publisher, string? Url, DateTime? OccurredAt);
public sealed record NodeInput(string? PhaseId, DateTime OccurredAt, int SameDayOrder, string Title, string? Summary, string? Description, string? Importance, string[]? Tags, SourceRef? EventSource, List<SourceRef>? SameTopicEvents);
public sealed record ProgressInput(DateTime OccurredAt, int SortOrder, string Title, string? Summary, SourceRef? EventSource, List<SourceRef>? SameTopicEvents);
public sealed record ReorderInput(string Direction);
public sealed record TimelineInput(string Title, string? Summary, string? CoverFrom, string? CoverTo, DateOnly? RangeStart, DateOnly? RangeEnd);
public sealed record SeedDocument(SeedTimeline Timeline, List<SeedPhase> Phases, List<SeedNode> Nodes);
public sealed record SeedTimeline(string Id, string Title, string? Summary, string? RangeStart, string? RangeEnd, string[]? CoverGradient);
public sealed record SeedPhase(string Id, string Name, int SortOrder, string ColorToken);
public sealed record SeedNode(string Id, string? PhaseId, DateTime OccurredAt, int SameDayOrder, string Title, string? Summary, string? Description, string Importance, string[] Tags, SourceRef? EventSource, List<SourceRef> SameTopicEvents, List<SeedProgress> Progress);
public sealed record SeedProgress(string Id, DateTime OccurredAt, string Title, string? Summary, SourceRef? EventSource, List<SourceRef> SameTopicEvents);
