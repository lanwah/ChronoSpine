namespace ChronoSpine.Api.Data;

public sealed class ChronoSpineDbContext(DbContextOptions<ChronoSpineDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Timeline> Timelines => Set<Timeline>();
    public DbSet<TimelinePhase> Phases => Set<TimelinePhase>();
    public DbSet<EventNode> Nodes => Set<EventNode>();
    public DbSet<ProgressItem> ProgressItems => Set<ProgressItem>();
    public DbSet<ShareLink> ShareLinks => Set<ShareLink>();
    public DbSet<IngestCandidate> IngestCandidates => Set<IngestCandidate>();
    public DbSet<IngestJob> IngestJobs => Set<IngestJob>();
    public DbSet<IngestSession> IngestSessions => Set<IngestSession>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<User>().HasKey(x => x.Id);
        model.Entity<User>().HasIndex(x => x.Email).IsUnique();
        model.Entity<Timeline>().HasKey(x => x.Id);
        model.Entity<TimelinePhase>().HasKey(x => x.Id);
        model.Entity<EventNode>().HasKey(x => x.Id);
        model.Entity<ProgressItem>().HasKey(x => x.Id);
        model.Entity<ShareLink>().HasKey(x => x.Id);
        model.Entity<IngestCandidate>().HasKey(x => x.Id);
        model.Entity<IngestJob>().HasKey(x => x.Id);
        model.Entity<IngestSession>().HasKey(x => x.Id);
        model.Entity<User>().HasMany(x => x.Timelines).WithOne(x => x.Owner).HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<Timeline>().HasMany(x => x.Phases).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.Nodes).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.ShareLinks).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.IngestCandidates).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.IngestJobs).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<Timeline>().HasMany(x => x.IngestSessions).WithOne(x => x.Timeline).HasForeignKey(x => x.TimelineId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<EventNode>().HasMany(x => x.Progress).WithOne(x => x.Node).HasForeignKey(x => x.NodeId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<EventNode>().HasIndex(x => new { x.TimelineId, x.OccurredAt, x.SameDayOrder });
        model.Entity<ShareLink>().HasIndex(x => x.Token).IsUnique();
        model.Entity<ShareLink>().HasIndex(x => x.TimelineId).IsUnique();
        model.Entity<Timeline>().HasIndex(x => x.OwnerId);
        model.Entity<IngestCandidate>().HasIndex(x => new { x.TimelineId, x.IngestStatus, x.CreatedAt });
        model.Entity<IngestCandidate>().HasIndex(x => x.DedupeFingerprint);
        model.Entity<IngestJob>().HasIndex(x => new { x.TimelineId, x.Status, x.CreatedAt });
        model.Entity<IngestJob>().HasIndex(x => x.OwnerId);
        model.Entity<IngestSession>().HasIndex(x => new { x.TimelineId, x.Status, x.UpdatedAt });
        model.Entity<IngestSession>().HasIndex(x => x.OwnerId);
    }
}

public sealed class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Timeline> Timelines { get; set; } = [];
}

public sealed class Timeline
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string OwnerId { get; set; } = "";
    public User Owner { get; set; } = null!;
    public string Title { get; set; } = "";
    public string? Summary { get; set; }
    public string CoverFrom { get; set; } = "#0d9488";
    public string CoverTo { get; set; } = "#1e3a5f";
    public DateOnly? RangeStart { get; set; }
    public DateOnly? RangeEnd { get; set; }
    /// <summary>private | public | unlisted — public catalog deferred (Q-402=A).</summary>
    public string Visibility { get; set; } = "private";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<TimelinePhase> Phases { get; set; } = [];
    public List<EventNode> Nodes { get; set; } = [];
    public List<ShareLink> ShareLinks { get; set; } = [];
    public List<IngestCandidate> IngestCandidates { get; set; } = [];
    public List<IngestJob> IngestJobs { get; set; } = [];
    public List<IngestSession> IngestSessions { get; set; } = [];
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

public sealed class IngestCandidate
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string SourceUrl { get; set; } = "";
    /// <summary>official | media | social | filing | session | agent | other</summary>
    public string SourceType { get; set; } = "official";
    public string? PublishedAtRaw { get; set; }
    public DateTime? PublishedAtNormalized { get; set; }
    public string? ProposedTitle { get; set; }
    public string? ProposedSummary { get; set; }
    public string? ProposedDescription { get; set; }
    public string ProposedTagsJson { get; set; } = "[]";
    public string EvidenceJson { get; set; } = "[]";
    public double Confidence { get; set; }
    public string ExtractionVersion { get; set; } = "todo-501";
    public string? DedupeFingerprint { get; set; }
    /// <summary>candidate | confirmed | rejected</summary>
    public string IngestStatus { get; set; } = "candidate";
    public string? CreatedNodeId { get; set; }
    public string PayloadJson { get; set; } = "{}";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class IngestJob
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string OwnerId { get; set; } = "";
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string OfficialSiteUrl { get; set; } = "";
    /// <summary>queued | running | completed | failed</summary>
    public string Status { get; set; } = "queued";
    public int MaxPages { get; set; } = 100;
    public int CandidateCount { get; set; }
    public string MetricsJson { get; set; } = "{}";
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class IngestSession
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string OwnerId { get; set; } = "";
    public string TimelineId { get; set; } = "";
    public Timeline Timeline { get; set; } = null!;
    public string? Topic { get; set; }
    /// <summary>active | closed</summary>
    public string Status { get; set; } = "active";
    public string MessagesJson { get; set; } = "[]";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
