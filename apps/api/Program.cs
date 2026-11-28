using ChronoSpine.Api.Data;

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

// Authentication belongs to a later phase. Add authentication middleware here when it is designed.

app.Run();

public sealed record HealthResponse(bool Ok, string Service)
{
    public static readonly HealthResponse Healthy = new(true, "chronospine-api");
}

public partial class Program;
