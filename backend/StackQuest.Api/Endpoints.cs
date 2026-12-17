using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace StackQuest.Api;

public record BossResultRequest(
    [property: Required, RegularExpression("^[a-z0-9-]{1,40}$")] string Island,
    [property: Required, RegularExpression("^[SABC]$")] string Grade,
    [property: Range(0, 100)] int Score,
    [property: Range(0, 36_000)] int Seconds);

public record LeaderRow(string Name, int BestScore, int Bosses);

public static class Endpoints
{
    public const int MaxSaveBytes = 1_000_000;

    public static void MapGameApi(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api");

        // Register / login / refresh from ASP.NET Core Identity (bearer tokens), under /api.
        api.MapIdentityApi<IdentityUser>();

        api.MapGet("/health", () => Results.Ok(new { status = "ok" }));

        var me = api.MapGroup("").RequireAuthorization();

        me.MapGet("/progress", async (ClaimsPrincipal user, AppDb db) =>
        {
            var p = await db.Progress.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == UserId(user));
            return Results.Text(p?.Json ?? "null", "application/json");
        });

        // Trust boundary: the body is client JSON. Check shape and size before storing it.
        me.MapPut("/progress", async (ClaimsPrincipal user, JsonElement body, AppDb db) =>
        {
            var json = body.GetRawText();
            if (json.Length > MaxSaveBytes) return Results.Problem("Save too large.", statusCode: 413);
            if (body.ValueKind != JsonValueKind.Object || !body.TryGetProperty("cards", out var cards) || cards.ValueKind != JsonValueKind.Object
                || !body.TryGetProperty("profile", out var profile) || profile.ValueKind != JsonValueKind.Object)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["body"] = ["Expected { cards: {...}, profile: {...} }."] });

            var id = UserId(user);
            var row = await db.Progress.FindAsync(id);
            if (row is null) db.Progress.Add(row = new PlayerProgress { UserId = id, Json = json });
            row.Json = json;
            row.UpdatedAtUtc = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        me.MapPost("/boss/results", async (ClaimsPrincipal user, BossResultRequest req, AppDb db) =>
        {
            var r = new BossResult { UserId = UserId(user), Island = req.Island, Grade = req.Grade, Score = req.Score, Seconds = req.Seconds, CreatedAtUtc = DateTime.UtcNow };
            db.BossResults.Add(r);
            await db.SaveChangesAsync();
            return Results.Created($"/api/boss/results/{r.Id}", new { r.Id });
        });

        // Score = sum over islands of each player's best boss score. Names are masked (no emails leak).
        api.MapGet("/leaderboard", async (AppDb db) =>
        {
            var best = await db.BossResults
                .GroupBy(r => new { r.UserId, r.Island })
                .Select(g => new { g.Key.UserId, Best = g.Max(r => r.Score) })
                .ToListAsync();
            var top = best.GroupBy(b => b.UserId)
                .Select(g => new { UserId = g.Key, Total = g.Sum(x => x.Best), Bosses = g.Count() })
                .OrderByDescending(x => x.Total).Take(20).ToList();
            var ids = top.Select(t => t.UserId).ToList();
            var names = await db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.UserName ?? "?");
            return top.Select(t => new LeaderRow(Mask(names.GetValueOrDefault(t.UserId, "?")), t.Total, t.Bosses));
        });
    }

    private static string UserId(ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier)!;

    public static string Mask(string userName)
    {
        var local = userName.Split('@')[0];
        return local.Length <= 2 ? local + "***" : local[..2] + "***";
    }
}
