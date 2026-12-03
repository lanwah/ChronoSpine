using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ChronoSpine.Api.Auth;
using ChronoSpine.Api.Data;
using ChronoSpine.Api.Ingest;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
// Local overrides (gitignored): defaults ← appsettings.local.json ← env
builder.Configuration.AddJsonFile("appsettings.local.json", optional: true, reloadOnChange: true);
builder.Configuration.AddEnvironmentVariables();

builder.Services.AddDbContext<ChronoSpineDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("ChronoSpine")));

var jwtSection = builder.Configuration.GetSection("Jwt");
var jwtOptions = jwtSection.Get<JwtOptions>() ?? new JwtOptions();
if (string.IsNullOrWhiteSpace(jwtOptions.Key) || jwtOptions.Key.Length < 32)
    throw new InvalidOperationException("Jwt:Key must be configured and at least 32 characters.");
builder.Services.AddSingleton(jwtOptions);
builder.Services.AddSingleton<JwtTokenIssuer>();
builder.Services.AddSingleton<PasswordHasher<User>>();
builder.Services.AddChronoSpineIngest(builder.Configuration);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
            NameClaimType = ClaimTypes.NameIdentifier,
        };
    });
builder.Services.AddAuthorization();

builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ChronoSpineDbContext>();
    await db.Database.MigrateAsync();
    await DemoUserBootstrap.EnsureDemoUserAndOrphansAsync(db);
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(HealthResponse.Healthy));
app.MapGet("/api/health", () => Results.Ok(HealthResponse.Healthy));

app.MapPost("/api/auth/register", async (
    RegisterInput input,
    ChronoSpineDbContext db,
    PasswordHasher<User> hasher,
    JwtTokenIssuer tokens) =>
{
    var email = NormalizeEmail(input.Email);
    if (email is null) return Results.BadRequest(new { error = "email is required" });
    if (string.IsNullOrWhiteSpace(input.Password) || input.Password.Length < 6)
        return Results.BadRequest(new { error = "password must be at least 6 characters" });
    if (await db.Users.AnyAsync(x => x.Email == email))
        return Results.Conflict(new { error = "email already registered" });

    var user = new User
    {
        Email = email,
        DisplayName = string.IsNullOrWhiteSpace(input.DisplayName) ? email.Split('@')[0] : input.DisplayName.Trim(),
        CreatedAt = DateTime.UtcNow,
    };
    user.PasswordHash = hasher.HashPassword(user, input.Password);
    db.Users.Add(user);
    await db.SaveChangesAsync();
    return Results.Created("/api/me", AuthResponse(tokens, user));
});

app.MapPost("/api/auth/login", async (
    LoginInput input,
    ChronoSpineDbContext db,
    PasswordHasher<User> hasher,
    JwtTokenIssuer tokens) =>
{
    var email = NormalizeEmail(input.Email);
    if (email is null || string.IsNullOrWhiteSpace(input.Password))
        return Results.Unauthorized();

    var user = await db.Users.SingleOrDefaultAsync(x => x.Email == email);
    if (user is null) return Results.Unauthorized();
    var result = hasher.VerifyHashedPassword(user, user.PasswordHash, input.Password);
    if (result == PasswordVerificationResult.Failed) return Results.Unauthorized();
    return Results.Ok(AuthResponse(tokens, user));
});

app.MapGet("/api/me", async (ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId);
    return user is null ? Results.Unauthorized() : Results.Ok(ToUserDto(user));
}).RequireAuthorization();

app.MapPost("/api/ingest/bootstrap", async (
    BootstrapIngestInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, input.TimelineId);
    if (access.Error is not null) return access.Error;
    if (!Uri.TryCreate(input.OfficialSiteUrl, UriKind.Absolute, out _))
        return Results.BadRequest(new { error = "officialSiteUrl must be a valid absolute URL" });

    var now = DateTime.UtcNow;
    var job = new IngestJob
    {
        OwnerId = access.Timeline!.OwnerId,
        TimelineId = input.TimelineId,
        OfficialSiteUrl = input.OfficialSiteUrl.Trim(),
        MaxPages = input.MaxPages is null || input.MaxPages <= 0 ? 100 : Math.Min(input.MaxPages.Value, 1000),
        Status = "queued",
        CreatedAt = now,
        UpdatedAt = now,
    };
    db.IngestJobs.Add(job);
    await db.SaveChangesAsync();

    return Results.Accepted($"/api/ingest/jobs/{job.Id}", new
    {
        jobId = job.Id,
        job.Status,
        job.TimelineId,
        job.OfficialSiteUrl,
        job.MaxPages,
        job.CreatedAt,
    });
}).RequireAuthorization();

app.MapGet("/api/ingest/jobs/{jobId}", async (
    string jobId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var row = await db.IngestJobs.SingleOrDefaultAsync(x => x.Id == jobId);
    if (row is null) return Results.NotFound();
    if (row.OwnerId != userId) return Results.Forbid();
    return Results.Ok(ToIngestJobDto(row));
}).RequireAuthorization();

app.MapGet("/api/timelines/{timelineId}/ingest/jobs", async (
    string timelineId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, timelineId);
    if (access.Error is not null) return access.Error;
    var rows = await db.IngestJobs
        .Where(x => x.TimelineId == timelineId)
        .OrderByDescending(x => x.CreatedAt)
        .Take(20)
        .ToListAsync();
    return Results.Ok(rows.Select(ToIngestJobDto));
}).RequireAuthorization();

app.MapPost("/api/ingest/jobs/{jobId}/retry", async (
    string jobId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var job = await db.IngestJobs.SingleOrDefaultAsync(x => x.Id == jobId);
    if (job is null) return Results.NotFound();
    if (job.OwnerId != userId) return Results.Forbid();
    var status = (job.Status ?? "").Trim().ToLowerInvariant();
    if (status is not ("failed" or "running"))
        return Results.BadRequest(new { error = "only failed or interrupted (running) jobs can be retried" });

    job.Status = "queued";
    job.ErrorMessage = null;
    job.MetricsJson = "{}";
    job.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Ok(ToIngestJobDto(job));
}).RequireAuthorization();

app.MapPost("/api/ingest/analyze", async (
    AnalyzeIngestInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db,
    AnalyzeIngestService analyze,
    CancellationToken cancellationToken) =>
{
    var access = await RequireOwnerAsync(db, principal, input.TimelineId);
    if (access.Error is not null) return access.Error;

    try
    {
        var created = await analyze.AnalyzeAsync(
            db,
            input.TimelineId,
            input.SourceUrl,
            input.Topic,
            cancellationToken);
        await TouchTimelineAsync(db, input.TimelineId);
        await db.SaveChangesAsync(cancellationToken);

        var nodes = await db.Nodes.Where(x => x.TimelineId == input.TimelineId).ToListAsync(cancellationToken);
        var peers = await db.IngestCandidates
            .Where(x => x.TimelineId == input.TimelineId)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .ToListAsync(cancellationToken);

        return Results.Ok(new
        {
            createdCount = created.Count,
            candidates = created.Select(c => ToIngestCandidateDto(c, IngestDedupe.FindMatches(c, nodes, peers))),
        });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = "analyze ingest failed", detail = ex.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/ingest/candidates", async (
    AgentCandidatesInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, input.TimelineId);
    if (access.Error is not null) return access.Error;

    if (!string.IsNullOrWhiteSpace(input.SourceType)
        && !AgentCandidateIngest.IsAgentSource(input.SourceType))
        return Results.BadRequest(new { error = "sourceType 首版仅支持 agent" });

    try
    {
        var created = AgentCandidateIngest.Materialize(
            db,
            input.TimelineId,
            input.Provenance,
            input.Events ?? []);
        await TouchTimelineAsync(db, input.TimelineId);
        await db.SaveChangesAsync();

        var nodes = await db.Nodes.Where(x => x.TimelineId == input.TimelineId).ToListAsync();
        var peers = await db.IngestCandidates
            .Where(x => x.TimelineId == input.TimelineId)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .ToListAsync();

        return Results.Ok(new
        {
            createdCount = created.Count,
            candidates = created.Select(c => ToIngestCandidateDto(c, IngestDedupe.FindMatches(c, nodes, peers))),
        });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/ingest/node", async (
    NodeIngestInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db,
    IUrlIngestExtractor extractor,
    CancellationToken cancellationToken) =>
{
    var access = await RequireOwnerAsync(db, principal, input.TimelineId);
    if (access.Error is not null) return access.Error;
    if (!Uri.TryCreate(input.NodeUrl, UriKind.Absolute, out _))
        return Results.BadRequest(new { error = "nodeUrl must be a valid absolute URL" });

    UrlIngestExtractionResult extraction;
    try
    {
        extraction = await extractor.ExtractAsync(input.NodeUrl.Trim(), cancellationToken);
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = "failed to fetch or parse nodeUrl", detail = ex.Message });
    }

    var now = DateTime.UtcNow;
    var candidate = new IngestCandidate
    {
        TimelineId = input.TimelineId,
        SourceUrl = input.NodeUrl.Trim(),
        SourceType = "official",
        IngestStatus = "candidate",
        Confidence = extraction.Confidence,
        PublishedAtRaw = extraction.PublishedAtRaw,
        PublishedAtNormalized = extraction.PublishedAtNormalized,
        ProposedTitle = extraction.Title,
        ProposedSummary = extraction.Summary,
        ProposedDescription = extraction.Description,
        ProposedTagsJson = JsonSerializer.Serialize(extraction.Tags),
        EvidenceJson = JsonSerializer.Serialize(extraction.Evidence),
        PayloadJson = "{}",
        ExtractionVersion = IngestServiceCollectionExtensions.ResolveExtractionVersion(extractor),
        DedupeFingerprint = IngestDedupe.BuildFingerprint(input.NodeUrl, extraction.Title, extraction.PublishedAtNormalized),
        CreatedAt = now,
        UpdatedAt = now,
    };
    db.IngestCandidates.Add(candidate);
    await TouchTimelineAsync(db, input.TimelineId);
    await db.SaveChangesAsync();

    var nodes = await db.Nodes.Where(x => x.TimelineId == input.TimelineId).ToListAsync();
    var peers = await db.IngestCandidates
        .Where(x => x.TimelineId == input.TimelineId && x.Id != candidate.Id)
        .OrderByDescending(x => x.CreatedAt)
        .Take(100)
        .ToListAsync();
    return Results.Created(
        $"/api/ingest/candidates/{candidate.Id}",
        ToIngestCandidateDto(candidate, IngestDedupe.FindMatches(candidate, nodes, peers)));
}).RequireAuthorization();

app.MapGet("/api/timelines/{timelineId}/ingest/candidates", async (
    string timelineId,
    string? status,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, timelineId);
    if (access.Error is not null) return access.Error;

    var q = db.IngestCandidates.Where(x => x.TimelineId == timelineId);
    if (!string.IsNullOrWhiteSpace(status))
        q = q.Where(x => x.IngestStatus == status.Trim().ToLowerInvariant());

    // Event time ascending (null dates last); CreatedAt/Id as stable tiebreakers.
    var rows = await q
        .OrderBy(x => x.PublishedAtNormalized == null)
        .ThenBy(x => x.PublishedAtNormalized)
        .ThenBy(x => x.CreatedAt)
        .ThenBy(x => x.Id)
        .Take(100)
        .ToListAsync();
    var nodes = await db.Nodes.Where(x => x.TimelineId == timelineId).ToListAsync();
    return Results.Ok(rows.Select(c => ToIngestCandidateDto(c, IngestDedupe.FindMatches(c, nodes, rows))));
}).RequireAuthorization();

app.MapPut("/api/ingest/candidates/{candidateId}", async (
    string candidateId,
    IngestCandidateUpdateInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var candidate = await db.IngestCandidates.SingleOrDefaultAsync(x => x.Id == candidateId);
    if (candidate is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, candidate.TimelineId);
    if (access.Error is not null) return access.Error;
    if (!string.Equals(candidate.IngestStatus, "candidate", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { error = "only candidate status can be edited" });

    candidate.ProposedTitle = string.IsNullOrWhiteSpace(input.ProposedTitle) ? candidate.ProposedTitle : input.ProposedTitle.Trim();
    candidate.ProposedSummary = string.IsNullOrWhiteSpace(input.ProposedSummary) ? null : input.ProposedSummary.Trim();
    candidate.ProposedDescription = string.IsNullOrWhiteSpace(input.ProposedDescription) ? null : input.ProposedDescription.Trim();
    candidate.PublishedAtRaw = string.IsNullOrWhiteSpace(input.PublishedAtRaw) ? candidate.PublishedAtRaw : input.PublishedAtRaw.Trim();
    candidate.PublishedAtNormalized = input.PublishedAtNormalized ?? candidate.PublishedAtNormalized;
    if (input.ProposedTags is { Length: > 0 })
        candidate.ProposedTagsJson = JsonSerializer.Serialize(input.ProposedTags.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct());
    if (input.EvidenceSnippets is { Length: > 0 })
        candidate.EvidenceJson = JsonSerializer.Serialize(input.EvidenceSnippets.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => new IngestEvidenceDto(x.Trim(), "manual", candidate.SourceUrl)));
    candidate.DedupeFingerprint = IngestDedupe.BuildFingerprint(
        candidate.SourceUrl,
        candidate.ProposedTitle,
        candidate.PublishedAtNormalized);
    candidate.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();

    var nodes = await db.Nodes.Where(x => x.TimelineId == candidate.TimelineId).ToListAsync();
    var peers = await db.IngestCandidates
        .Where(x => x.TimelineId == candidate.TimelineId && x.Id != candidate.Id)
        .OrderByDescending(x => x.CreatedAt)
        .Take(100)
        .ToListAsync();
    return Results.Ok(ToIngestCandidateDto(candidate, IngestDedupe.FindMatches(candidate, nodes, peers)));
}).RequireAuthorization();

app.MapPost("/api/ingest/sessions", async (
    CreateIngestSessionInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, input.TimelineId);
    if (access.Error is not null) return access.Error;
    var userId = CurrentUserId(principal)!;
    var now = DateTime.UtcNow;
    var session = new IngestSession
    {
        OwnerId = userId,
        TimelineId = input.TimelineId,
        Topic = string.IsNullOrWhiteSpace(input.Topic) ? null : input.Topic.Trim(),
        Status = "active",
        MessagesJson = "[]",
        CreatedAt = now,
        UpdatedAt = now,
    };
    db.IngestSessions.Add(session);
    await db.SaveChangesAsync();
    return Results.Created($"/api/ingest/sessions/{session.Id}", ToIngestSessionDto(session));
}).RequireAuthorization();

app.MapGet("/api/timelines/{timelineId}/ingest/sessions", async (
    string timelineId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, timelineId);
    if (access.Error is not null) return access.Error;
    var rows = await db.IngestSessions
        .Where(x => x.TimelineId == timelineId)
        .OrderByDescending(x => x.UpdatedAt)
        .Take(50)
        .ToListAsync();
    return Results.Ok(rows.Select(ToIngestSessionDto));
}).RequireAuthorization();

app.MapGet("/api/ingest/sessions/{sessionId}", async (
    string sessionId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var session = await db.IngestSessions.SingleOrDefaultAsync(x => x.Id == sessionId);
    if (session is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, session.TimelineId);
    if (access.Error is not null) return access.Error;
    return Results.Ok(ToIngestSessionDto(session));
}).RequireAuthorization();

app.MapPost("/api/ingest/sessions/{sessionId}/messages", async (
    string sessionId,
    IngestSessionMessageInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db,
    SessionIngestService sessions,
    CancellationToken cancellationToken) =>
{
    var session = await db.IngestSessions.SingleOrDefaultAsync(x => x.Id == sessionId);
    if (session is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, session.TimelineId);
    if (access.Error is not null) return access.Error;
    if (!string.Equals(session.Status, "active", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { error = "session is closed" });
    if (string.IsNullOrWhiteSpace(input.Content))
        return Results.BadRequest(new { error = "content is required" });

    try
    {
        await sessions.AppendUserAndReplyAsync(session, input.Content, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return Results.Ok(ToIngestSessionDto(session));
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = "session chat failed", detail = ex.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/ingest/sessions/{sessionId}/extract", async (
    string sessionId,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db,
    SessionIngestService sessions,
    CancellationToken cancellationToken) =>
{
    var session = await db.IngestSessions.SingleOrDefaultAsync(x => x.Id == sessionId);
    if (session is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, session.TimelineId);
    if (access.Error is not null) return access.Error;

    try
    {
        var created = await sessions.ExtractCandidatesAsync(session, db, cancellationToken);
        await TouchTimelineAsync(db, session.TimelineId);
        await db.SaveChangesAsync(cancellationToken);

        var nodes = await db.Nodes.Where(x => x.TimelineId == session.TimelineId).ToListAsync(cancellationToken);
        var peers = await db.IngestCandidates
            .Where(x => x.TimelineId == session.TimelineId)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .ToListAsync(cancellationToken);

        return Results.Ok(new
        {
            sessionId = session.Id,
            createdCount = created.Count,
            candidates = created.Select(c => ToIngestCandidateDto(c, IngestDedupe.FindMatches(c, nodes, peers))),
        });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = "session extract failed", detail = ex.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/ingest/confirm", async (
    ConfirmIngestInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var candidate = await db.IngestCandidates.SingleOrDefaultAsync(x => x.Id == input.CandidateId);
    if (candidate is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, candidate.TimelineId);
    if (access.Error is not null) return access.Error;
    if (!string.Equals(candidate.IngestStatus, "candidate", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { error = "candidate already processed" });

    var action = (input.Action ?? "").Trim().ToLowerInvariant();
    if (action == "reject")
    {
        candidate.IngestStatus = "rejected";
        candidate.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Results.Ok(ToIngestCandidateDto(candidate));
    }

    if (action != "create_or_update")
        return Results.BadRequest(new { error = "action must be create_or_update or reject" });

    var evidence = Read<List<IngestEvidenceDto>>(candidate.EvidenceJson) ?? [];
    if (evidence.Count == 0)
        return Results.BadRequest(new { error = "candidate must include evidence before confirmation" });
    if (string.IsNullOrWhiteSpace(candidate.ProposedTitle))
        return Results.BadRequest(new { error = "candidate missing proposedTitle" });
    if (candidate.PublishedAtNormalized is null)
        return Results.BadRequest(new { error = "candidate missing publishedAtNormalized" });

    var nodes = await db.Nodes.Where(x => x.TimelineId == candidate.TimelineId).ToListAsync();
    var matches = IngestDedupe.FindMatches(candidate, nodes, []);
    var exactNodeMatch = matches.FirstOrDefault(m =>
        m.Kind == IngestDedupe.KindExact && m.TargetType == IngestDedupe.TargetNode);

    if (exactNodeMatch is not null)
    {
        var existing = nodes.Single(n => n.Id == exactNodeMatch.TargetId);
        var topics = Read<List<SourceRef>>(existing.SameTopicJson) ?? [];
        var already = topics.Any(t =>
            !string.IsNullOrWhiteSpace(t.Url)
            && string.Equals(t.Url, candidate.SourceUrl, StringComparison.OrdinalIgnoreCase));
        if (!already)
        {
            topics.Add(new SourceRef(
                candidate.ProposedTitle!.Trim(),
                null,
                candidate.SourceUrl,
                candidate.PublishedAtNormalized));
            existing.SameTopicJson = JsonSerializer.Serialize(topics);
        }

        candidate.IngestStatus = "confirmed";
        candidate.CreatedNodeId = existing.Id;
        candidate.UpdatedAt = DateTime.UtcNow;
        await TouchTimelineAsync(db, candidate.TimelineId);
        await db.SaveChangesAsync();

        return Results.Ok(new
        {
            action = "merged_same_topic",
            candidate = ToIngestCandidateDto(candidate, matches),
            updatedNode = ToNodeDto(existing),
        });
    }

    var sameTopicSeed = matches
        .Where(m => m.TargetType == IngestDedupe.TargetNode)
        .Select(m => new SourceRef(
            m.Title ?? m.SourceUrl ?? "同题来源",
            null,
            m.SourceUrl,
            null))
        .Where(r => !string.IsNullOrWhiteSpace(r.Url))
        .GroupBy(r => r.Url!, StringComparer.OrdinalIgnoreCase)
        .Select(g => g.First())
        .Take(5)
        .ToList();

    var sameDayCount = nodes.Count(x => x.OccurredAt.Date == candidate.PublishedAtNormalized.Value.Date);
    var eventSource = AgentCandidateIngest.IsAgentSource(candidate.SourceType)
        ? AgentCandidateIngest.BuildEventSource(candidate, evidence)
        : new SourceRef(
            candidate.SourceUrl,
            null,
            candidate.SourceUrl,
            candidate.PublishedAtNormalized);
    var node = new EventNode
    {
        TimelineId = candidate.TimelineId,
        OccurredAt = candidate.PublishedAtNormalized.Value,
        SameDayOrder = sameDayCount,
        Title = candidate.ProposedTitle.Trim(),
        Summary = candidate.ProposedSummary,
        Description = candidate.ProposedDescription,
        Importance = "normal",
        TagsJson = string.IsNullOrWhiteSpace(candidate.ProposedTagsJson) ? "[]" : candidate.ProposedTagsJson,
        EventSourceJson = JsonSerializer.Serialize(eventSource),
        SameTopicJson = JsonSerializer.Serialize(sameTopicSeed),
    };
    db.Nodes.Add(node);
    candidate.IngestStatus = "confirmed";
    candidate.CreatedNodeId = node.Id;
    candidate.UpdatedAt = DateTime.UtcNow;
    await TouchTimelineAsync(db, candidate.TimelineId);
    await db.SaveChangesAsync();

    return Results.Ok(new
    {
        action = "created",
        candidate = ToIngestCandidateDto(candidate, matches),
        createdNode = ToNodeDto(node),
    });
}).RequireAuthorization();

app.MapPost("/api/seed", async (ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();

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
    var ownerId = AuthConstants.DemoUserId;
    if (!await db.Users.AnyAsync(x => x.Id == ownerId))
        ownerId = userId;

    var timeline = new Timeline
    {
        Id = seed.Timeline.Id,
        OwnerId = ownerId,
        Title = seed.Timeline.Title,
        Summary = seed.Timeline.Summary,
        CoverFrom = coverFrom,
        CoverTo = coverTo,
        Visibility = "private",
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
}).RequireAuthorization();

app.MapGet("/api/timelines", async (ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();

    var rows = await db.Timelines
        .Where(x => x.OwnerId == userId)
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
            x.Visibility,
            x.OwnerId,
            x.CreatedAt,
            x.UpdatedAt,
            NodeCount = x.Nodes.Count,
        })
        .ToListAsync();
    return Results.Ok(rows);
}).RequireAuthorization();

app.MapPost("/api/timelines", async (TimelineInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(input.Title))
        return Results.BadRequest(new { error = "title is required" });

    var now = DateTime.UtcNow;
    var timeline = ApplyTimelineMeta(new Timeline
    {
        OwnerId = userId,
        CreatedAt = now,
        UpdatedAt = now,
    }, input);
    db.Timelines.Add(timeline);
    await db.SaveChangesAsync();
    return Results.Created($"/api/timelines/{timeline.Id}", ToTimelineListDto(timeline, 0));
}).RequireAuthorization();

app.MapPut("/api/timelines/{id}", async (string id, TimelineInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == id);
    if (timeline is null) return Results.NotFound();
    if (timeline.OwnerId != userId) return Results.Forbid();
    if (string.IsNullOrWhiteSpace(input.Title))
        return Results.BadRequest(new { error = "title is required" });

    ApplyTimelineMeta(timeline, input);
    timeline.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    var nodeCount = await db.Nodes.CountAsync(x => x.TimelineId == id);
    return Results.Ok(ToTimelineListDto(timeline, nodeCount));
}).RequireAuthorization();

app.MapDelete("/api/timelines/{id}", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == id);
    if (timeline is null) return Results.NotFound();
    if (timeline.OwnerId != userId) return Results.Forbid();
    db.Timelines.Remove(timeline);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/timelines/{id}", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var userId = CurrentUserId(principal);
    if (userId is null) return Results.Unauthorized();
    var t = await LoadTimelineAggregateAsync(db, id);
    if (t is null || t.OwnerId != userId) return Results.NotFound();
    return Results.Ok(ToTimelineDto(t));
}).RequireAuthorization();

app.MapGet("/api/timelines/{id}/phases", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;

    var phases = await db.Phases.Where(x => x.TimelineId == id).OrderBy(x => x.SortOrder).ThenBy(x => x.Name).ToListAsync();
    var counts = await db.Nodes
        .Where(x => x.TimelineId == id && x.PhaseId != null)
        .GroupBy(x => x.PhaseId!)
        .Select(g => new { PhaseId = g.Key, Count = g.Count() })
        .ToListAsync();
    var countMap = counts.ToDictionary(x => x.PhaseId, x => x.Count);
    return Results.Ok(phases.Select(p => ToPhaseWithStatsDto(p, countMap.GetValueOrDefault(p.Id))));
}).RequireAuthorization();

app.MapGet("/api/timelines/{id}/tags", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;

    var tagJsons = await db.Nodes.Where(x => x.TimelineId == id).Select(x => x.TagsJson).ToListAsync();
    return Results.Ok(CollectTagStats(tagJsons));
}).RequireAuthorization();

app.MapPost("/api/timelines/{id}/phases", async (string id, PhaseInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;
    var name = input.Name?.Trim() ?? "";
    if (string.IsNullOrWhiteSpace(name))
        return Results.BadRequest(new { error = "name is required" });

    var existing = await db.Phases
        .Where(x => x.TimelineId == id)
        .FirstOrDefaultAsync(x => x.Name.ToLower() == name.ToLower());
    if (existing is not null)
        return Results.Ok(ToPhaseDto(existing));

    var maxOrder = await db.Phases.Where(x => x.TimelineId == id).MaxAsync(x => (int?)x.SortOrder) ?? 0;
    var nextOrder = maxOrder + 1;
    var colorToken = PickColorToken(input.ColorToken, nextOrder);
    var phase = new TimelinePhase
    {
        TimelineId = id,
        Name = name,
        SortOrder = nextOrder,
        ColorToken = colorToken,
    };
    db.Phases.Add(phase);
    access.Timeline!.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Created($"/api/timelines/{id}/phases/{phase.Id}", ToPhaseDto(phase));
}).RequireAuthorization();

app.MapDelete("/api/timelines/{id}/phases/{phaseId}", async (string id, string phaseId, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;

    var phase = await db.Phases.SingleOrDefaultAsync(x => x.Id == phaseId && x.TimelineId == id);
    if (phase is null) return Results.NotFound();

    var linked = await db.Nodes.AnyAsync(x => x.TimelineId == id && x.PhaseId == phaseId);
    if (linked)
        return Results.Conflict(new { error = "phase has linked nodes" });

    db.Phases.Remove(phase);
    access.Timeline!.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/timelines/{id}/share", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;
    var link = await db.ShareLinks.SingleOrDefaultAsync(x => x.TimelineId == id);
    return link is null ? Results.NotFound() : Results.Ok(ToShareDto(link));
}).RequireAuthorization();

app.MapPost("/api/timelines/{id}/share", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;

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
}).RequireAuthorization();

app.MapDelete("/api/timelines/{id}/share", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;
    var link = await db.ShareLinks.SingleOrDefaultAsync(x => x.TimelineId == id);
    if (link is null) return Results.NotFound();
    db.ShareLinks.Remove(link);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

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
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, id);
    if (access.Error is not null) return access.Error;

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
}).RequireAuthorization();

app.MapPost("/api/timelines/{timelineId}/nodes", async (
    string timelineId,
    NodeInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var access = await RequireOwnerAsync(db, principal, timelineId);
    if (access.Error is not null) return access.Error;
    var phaseError = await ValidatePhaseIdAsync(db, timelineId, input.PhaseId);
    if (phaseError is not null) return phaseError;
    var node = ApplyNode(new EventNode { TimelineId = timelineId }, input);
    db.Nodes.Add(node);
    access.Timeline!.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Created($"/api/nodes/{node.Id}", ToNodeDto(node));
}).RequireAuthorization();

app.MapPut("/api/nodes/{id}", async (string id, NodeInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.Include(x => x.Progress).SingleOrDefaultAsync(x => x.Id == id);
    if (node is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, node.TimelineId);
    if (access.Error is not null) return access.Error;
    var phaseError = await ValidatePhaseIdAsync(db, node.TimelineId, input.PhaseId);
    if (phaseError is not null) return phaseError;
    ApplyNode(node, input);
    await TouchTimelineAsync(db, node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Ok(ToNodeDto(node));
}).RequireAuthorization();

app.MapDelete("/api/nodes/{id}", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.FindAsync(id);
    if (node is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, node.TimelineId);
    if (access.Error is not null) return access.Error;
    var timelineId = node.TimelineId;
    db.Nodes.Remove(node);
    await TouchTimelineAsync(db, timelineId);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

app.MapPost("/api/nodes/{id}/reorder", async (string id, ReorderInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.SingleOrDefaultAsync(x => x.Id == id);
    if (node is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, node.TimelineId);
    if (access.Error is not null) return access.Error;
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
}).RequireAuthorization();

app.MapPost("/api/nodes/{nodeId}/progress", async (
    string nodeId,
    ProgressInput input,
    ClaimsPrincipal principal,
    ChronoSpineDbContext db) =>
{
    var node = await db.Nodes.SingleOrDefaultAsync(x => x.Id == nodeId);
    if (node is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, node.TimelineId);
    if (access.Error is not null) return access.Error;
    var p = ApplyProgress(new ProgressItem { NodeId = nodeId }, input);
    db.ProgressItems.Add(p);
    await TouchTimelineAsync(db, node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Created($"/api/progress/{p.Id}", ToProgressDto(p));
}).RequireAuthorization();

app.MapPut("/api/progress/{id}", async (string id, ProgressInput input, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var p = await db.ProgressItems.Include(x => x.Node).SingleOrDefaultAsync(x => x.Id == id);
    if (p is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, p.Node.TimelineId);
    if (access.Error is not null) return access.Error;
    ApplyProgress(p, input);
    await TouchTimelineAsync(db, p.Node.TimelineId);
    await db.SaveChangesAsync();
    return Results.Ok(ToProgressDto(p));
}).RequireAuthorization();

app.MapDelete("/api/progress/{id}", async (string id, ClaimsPrincipal principal, ChronoSpineDbContext db) =>
{
    var p = await db.ProgressItems.Include(x => x.Node).SingleOrDefaultAsync(x => x.Id == id);
    if (p is null) return Results.NotFound();
    var access = await RequireOwnerAsync(db, principal, p.Node.TimelineId);
    if (access.Error is not null) return access.Error;
    var timelineId = p.Node.TimelineId;
    db.ProgressItems.Remove(p);
    await TouchTimelineAsync(db, timelineId);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

app.Run();

static string? CurrentUserId(ClaimsPrincipal principal) =>
    principal.FindFirstValue(ClaimTypes.NameIdentifier)
    ?? principal.FindFirstValue(JwtRegisteredClaimNames.Sub);

static string? NormalizeEmail(string? email)
{
    if (string.IsNullOrWhiteSpace(email)) return null;
    return email.Trim().ToLowerInvariant();
}

static object AuthResponse(JwtTokenIssuer tokens, User user) => new
{
    token = tokens.CreateToken(user),
    user = ToUserDto(user),
};

static object ToUserDto(User user) => new
{
    user.Id,
    user.Email,
    user.DisplayName,
    user.CreatedAt,
};

static async Task<(Timeline? Timeline, IResult? Error)> RequireOwnerAsync(
    ChronoSpineDbContext db,
    ClaimsPrincipal principal,
    string timelineId)
{
    var userId = CurrentUserId(principal);
    if (userId is null) return (null, Results.Unauthorized());
    var timeline = await db.Timelines.SingleOrDefaultAsync(x => x.Id == timelineId);
    if (timeline is null) return (null, Results.NotFound());
    if (timeline.OwnerId != userId) return (null, Results.Forbid());
    return (timeline, null);
}

static async Task TouchTimelineAsync(ChronoSpineDbContext db, string timelineId)
{
    var timeline = await db.Timelines.FindAsync(timelineId);
    if (timeline is not null) timeline.UpdatedAt = DateTime.UtcNow;
}

static async Task<IResult?> ValidatePhaseIdAsync(ChronoSpineDbContext db, string timelineId, string? phaseId)
{
    if (string.IsNullOrWhiteSpace(phaseId)) return null;
    var ok = await db.Phases.AnyAsync(p => p.TimelineId == timelineId && p.Id == phaseId);
    return ok ? null : Results.BadRequest(new { error = "invalid phaseId" });
}

static string PickColorToken(string? requested, int sortOrder)
{
    var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "teal", "amber", "violet" };
    if (!string.IsNullOrWhiteSpace(requested) && allowed.Contains(requested.Trim()))
        return requested.Trim().ToLowerInvariant();
    return (sortOrder % 3) switch
    {
        1 => "teal",
        2 => "amber",
        _ => "violet",
    };
}

static object ToPhaseDto(TimelinePhase p) => new { p.Id, p.Name, p.SortOrder, p.ColorToken };

static object ToPhaseWithStatsDto(TimelinePhase p, int nodeCount) => new { p.Id, p.Name, p.SortOrder, p.ColorToken, nodeCount };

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

static string NormalizeVisibility(string? value)
{
    var v = (value ?? "private").Trim().ToLowerInvariant();
    return v is "public" or "unlisted" or "private" ? v : "private";
}

static Timeline ApplyTimelineMeta(Timeline t, TimelineInput x)
{
    t.Title = x.Title.Trim();
    t.Summary = string.IsNullOrWhiteSpace(x.Summary) ? null : x.Summary.Trim();
    t.CoverFrom = string.IsNullOrWhiteSpace(x.CoverFrom) ? "#0d9488" : x.CoverFrom.Trim();
    t.CoverTo = string.IsNullOrWhiteSpace(x.CoverTo) ? "#1e3a5f" : x.CoverTo.Trim();
    t.RangeStart = x.RangeStart;
    t.RangeEnd = x.RangeEnd;
    t.Visibility = NormalizeVisibility(x.Visibility);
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
    t.Visibility,
    t.OwnerId,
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
    t.Visibility,
    t.OwnerId,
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

static object ToIngestCandidateDto(IngestCandidate c, IReadOnlyList<DedupeMatch>? matches = null) => new
{
    c.Id,
    c.TimelineId,
    c.SourceUrl,
    c.SourceType,
    c.PublishedAtRaw,
    c.PublishedAtNormalized,
    proposedTitle = c.ProposedTitle,
    proposedSummary = c.ProposedSummary,
    proposedDescription = c.ProposedDescription,
    proposedTags = Read<string[]>(c.ProposedTagsJson) ?? [],
    evidenceSnippets = Read<List<IngestEvidenceDto>>(c.EvidenceJson) ?? [],
    c.Confidence,
    c.ExtractionVersion,
    c.DedupeFingerprint,
    ingestStatus = c.IngestStatus,
    c.CreatedNodeId,
    dedupeMatches = (matches ?? []).Select(m => new
    {
        m.Kind,
        m.TargetType,
        m.TargetId,
        m.Title,
        m.SourceUrl,
        m.Score,
        m.Fingerprint,
    }),
    c.CreatedAt,
    c.UpdatedAt,
};

static object ToIngestJobDto(IngestJob job) => new
{
    job.Id,
    job.OwnerId,
    job.TimelineId,
    job.OfficialSiteUrl,
    job.Status,
    job.MaxPages,
    job.CandidateCount,
    metrics = Read<object>(job.MetricsJson),
    job.ErrorMessage,
    job.CreatedAt,
    job.UpdatedAt,
};

static object ToIngestSessionDto(IngestSession session) => new
{
    session.Id,
    session.OwnerId,
    session.TimelineId,
    session.Topic,
    session.Status,
    messages = Read<List<SessionMessageDto>>(session.MessagesJson) ?? [],
    session.CreatedAt,
    session.UpdatedAt,
};

static IReadOnlyList<object> CollectTagStats(IEnumerable<string> tagsJsonRows)
{
    var counts = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
    var names = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    foreach (var json in tagsJsonRows)
    {
        foreach (var raw in Read<string[]>(json) ?? [])
        {
            var tag = raw?.Trim();
            if (string.IsNullOrWhiteSpace(tag)) continue;
            names.TryAdd(tag, tag);
            counts[tag] = counts.GetValueOrDefault(tag) + 1;
        }
    }

    var comparer = StringComparer.Create(CultureInfo.GetCultureInfo("zh-CN"), ignoreCase: false);
    return names
        .OrderBy(kv => kv.Value, comparer)
        .Select(kv => (object)new { name = kv.Value, nodeCount = counts[kv.Key] })
        .ToList();
}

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
public sealed record TimelineInput(string Title, string? Summary, string? CoverFrom, string? CoverTo, DateOnly? RangeStart, DateOnly? RangeEnd, string? Visibility);
public sealed record PhaseInput(string Name, string? ColorToken);
public sealed record RegisterInput(string Email, string Password, string? DisplayName);
public sealed record LoginInput(string Email, string Password);
public sealed record BootstrapIngestInput(string TimelineId, string OfficialSiteUrl, int? MaxPages);
public sealed record NodeIngestInput(string TimelineId, string NodeUrl);
public sealed record AnalyzeIngestInput(string TimelineId, string? SourceUrl, string? Topic);
public sealed record AgentCandidatesInput(
    string TimelineId,
    string? SourceType,
    AgentProvenanceInput? Provenance,
    List<AgentEventInput>? Events);
public sealed record ConfirmIngestInput(string CandidateId, string Action);
public sealed record CreateIngestSessionInput(string TimelineId, string? Topic);
public sealed record IngestSessionMessageInput(string Content);
public sealed record IngestEvidenceDto(string Snippet, string? Locator, string? Url);
public sealed record IngestCandidateUpdateInput(
    string? ProposedTitle,
    string? ProposedSummary,
    string? ProposedDescription,
    string? PublishedAtRaw,
    DateTime? PublishedAtNormalized,
    string[]? ProposedTags,
    string[]? EvidenceSnippets);
public sealed record SeedDocument(SeedTimeline Timeline, List<SeedPhase> Phases, List<SeedNode> Nodes);
public sealed record SeedTimeline(string Id, string Title, string? Summary, string? RangeStart, string? RangeEnd, string[]? CoverGradient);
public sealed record SeedPhase(string Id, string Name, int SortOrder, string ColorToken);
public sealed record SeedNode(string Id, string? PhaseId, DateTime OccurredAt, int SameDayOrder, string Title, string? Summary, string? Description, string Importance, string[] Tags, SourceRef? EventSource, List<SourceRef> SameTopicEvents, List<SeedProgress> Progress);
public sealed record SeedProgress(string Id, DateTime OccurredAt, string Title, string? Summary, SourceRef? EventSource, List<SourceRef> SameTopicEvents);
