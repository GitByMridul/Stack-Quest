using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace StackQuest.Api;

/// <summary>EF Core context: Identity tables + game tables. SQLite locally; swap the provider for PostgreSQL in production.</summary>
public class AppDb(DbContextOptions<AppDb> options) : IdentityDbContext<IdentityUser>(options)
{
    public DbSet<PlayerProgress> Progress => Set<PlayerProgress>();
    public DbSet<BossResult> BossResults => Set<BossResult>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<PlayerProgress>().HasKey(p => p.UserId);
        b.Entity<BossResult>().HasIndex(r => new { r.UserId, r.Island });
    }
}

/// <summary>
/// The whole client save (FSRS cards + profile) as one JSON document per user.
/// The client merges (newest review per card wins) before it uploads, so the server stays simple.
/// </summary>
public class PlayerProgress
{
    public required string UserId { get; set; }
    public required string Json { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

public class BossResult
{
    public int Id { get; set; }
    public required string UserId { get; set; }
    public required string Island { get; set; }
    public required string Grade { get; set; }
    public int Score { get; set; }
    public int Seconds { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
