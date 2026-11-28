namespace ChronoSpine.Api.Data;

public sealed class ChronoSpineDbContext(DbContextOptions<ChronoSpineDbContext> options) : DbContext(options)
{
    public DbSet<Timeline> Timelines => Set<Timeline>();
    public DbSet<TimelinePhase> Phases => Set<TimelinePhase>();
    public DbSet<EventNode> Nodes => Set<EventNode>();
    public DbSet<ProgressItem> ProgressItems => Set<ProgressItem>();
    public DbSet<ShareLink> ShareLinks => Set<ShareLink>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Timeline>().HasKey(x => x.Id);
        model.Entity<TimelinePhase>().HasKey(x => x.Id);
        model.Entity<EventNode>().HasKey(x => x.Id);
        model.Entity<ProgressItem>().HasKey(x => x.Id);
        model.Entity<ShareLink>().HasKey(x => x.Id);
        model.Entity<Timeline>().HasMany(x => x.Phases).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.Nodes).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.ShareLinks).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<EventNode>().HasMany(x => x.Progress).WithOne(x => x.Node).HasForeignKey(x => x.NodeId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<EventNode>().HasIndex(x => new { x.TimelineId, x.OccurredAt, x.SameDayOrder });
        model.Entity<ShareLink>().HasIndex(x => x.Token).IsUnique();
        model.Entity<ShareLink>().HasIndex(x => x.TimelineId).IsUnique();
    }
}

public sealed class Timeline
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Title { get; set; } = "";
    public string? Summary { get; set; }
    public string CoverFrom { get; set; } = "#0d9488";
    public string CoverTo { get; set; } = "#1e3a5f";
    public DateOnly? RangeStart { get; set; }
    public DateOnly? RangeEnd { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<TimelinePhase> Phases { get; set; } = [];
    public List<EventNode> Nodes { get; set; } = [];
    public List<ShareLink> ShareLinks { get; set; } = [];
}

public sealed class ShareLink
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string Token { get; set; } = "";
    public bool ReadOnly { get; set; } = true;
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class TimelinePhase
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string Name { get; set; } = "";
    public int SortOrder { get; set; }
    public string ColorToken { get; set; } = "teal";
}

public sealed class EventNode
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string? PhaseId { get; set; }
    public DateTime OccurredAt { get; set; }
    public int SameDayOrder { get; set; }
    public string Title { get; set; } = "";
    public string? Summary { get; set; }
    public string? Description { get; set; }
    public string Importance { get; set; } = "normal";
    public string TagsJson { get; set; } = "[]";
    public string? EventSourceJson { get; set; }
    public string SameTopicJson { get; set; } = "[]";
    public List<ProgressItem> Progress { get; set; } = [];
}

public sealed class ProgressItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string NodeId { get; set; } = "";
    public EventNode Node { get; set; } = null!;
    public DateTime OccurredAt { get; set; }
    public int SortOrder { get; set; }
    public string Title { get; set; } = "";
    public string? Summary { get; set; }
    public string? EventSourceJson { get; set; }
    public string SameTopicJson { get; set; } = "[]";
}
