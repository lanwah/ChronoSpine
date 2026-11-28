namespace ChronoSpine.Api.Data;

public sealed class ChronoSpineDbContext(DbContextOptions<ChronoSpineDbContext> options) : DbContext(options)
{
    // Phase 0 intentionally has no business entities. Keep provider-neutral EF mappings here.
}
