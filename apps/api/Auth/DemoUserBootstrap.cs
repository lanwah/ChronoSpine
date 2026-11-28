using ChronoSpine.Api.Data;
using Microsoft.AspNetCore.Identity;

namespace ChronoSpine.Api.Auth;

public static class DemoUserBootstrap
{
    public static async Task EnsureDemoUserAndOrphansAsync(ChronoSpineDbContext db)
    {
        var hasher = new PasswordHasher<User>();
        var demo = await db.Users.SingleOrDefaultAsync(x => x.Id == AuthConstants.DemoUserId);
        if (demo is null)
        {
            demo = new User
            {
                Id = AuthConstants.DemoUserId,
                Email = AuthConstants.DemoEmail,
                DisplayName = AuthConstants.DemoDisplayName,
                CreatedAt = DateTime.UtcNow,
            };
            demo.PasswordHash = hasher.HashPassword(demo, AuthConstants.DemoPassword);
            db.Users.Add(demo);
            await db.SaveChangesAsync();
        }

        var ownerIds = await db.Users.Select(x => x.Id).ToListAsync();
        var orphans = await db.Timelines
            .Where(x => x.OwnerId == "" || !ownerIds.Contains(x.OwnerId))
            .ToListAsync();

        if (orphans.Count == 0) return;

        foreach (var t in orphans)
        {
            t.OwnerId = AuthConstants.DemoUserId;
            if (string.IsNullOrWhiteSpace(t.Visibility)) t.Visibility = "private";
        }
        await db.SaveChangesAsync();
    }
}
