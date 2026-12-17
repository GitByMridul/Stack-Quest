using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using StackQuest.Api;

namespace StackQuest.Api.Tests;

/// <summary>Real HTTP pipeline (WebApplicationFactory) against a throwaway SQLite file.</summary>
public class ApiTests : IClassFixture<ApiTests.Factory>
{
    public class Factory : WebApplicationFactory<Program>
    {
        private readonly string _db = Path.Combine(Path.GetTempPath(), $"sq-test-{Guid.NewGuid():N}.db");
        protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder) =>
            builder.UseSetting("ConnectionStrings:Default", $"Data Source={_db}");
    }

    private readonly Factory _factory;
    public ApiTests(Factory factory) => _factory = factory;

    private async Task<HttpClient> LoggedIn(string email)
    {
        var c = _factory.CreateClient();
        await c.PostAsJsonAsync("/api/register", new { email, password = "Passw0rd!" });
        var login = await c.PostAsJsonAsync("/api/login", new { email, password = "Passw0rd!" });
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    [Fact]
    public async Task Progress_requires_auth()
    {
        var res = await _factory.CreateClient().GetAsync("/api/progress");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Progress_syncs_across_two_browsers_for_one_user()
    {
        var browserA = await LoggedIn("sync@example.com");
        Assert.Equal("null", await browserA.GetStringAsync("/api/progress"));

        var save = new { cards = new { cg001 = new { reps = 3 } }, profile = new { xp = 40 }, updatedAt = 1 };
        var put = await browserA.PutAsJsonAsync("/api/progress", save);
        Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);

        var browserB = await LoggedIn("sync@example.com");
        var got = await browserB.GetFromJsonAsync<JsonElement>("/api/progress");
        Assert.Equal(3, got.GetProperty("cards").GetProperty("cg001").GetProperty("reps").GetInt32());

        var other = await LoggedIn("other@example.com");
        Assert.Equal("null", await other.GetStringAsync("/api/progress")); // per-user isolation
    }

    [Fact]
    public async Task Progress_rejects_malformed_saves()
    {
        var c = await LoggedIn("bad@example.com");
        var res = await c.PutAsJsonAsync("/api/progress", new { hello = "world" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Boss_results_are_validated_and_feed_the_leaderboard()
    {
        var c = await LoggedIn("leader@example.com");
        var bad = await c.PostAsJsonAsync("/api/boss/results", new { island = "component-grove", grade = "Z", score = 50, seconds = 10 });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        foreach (var score in new[] { 60, 90 })
        {
            var ok = await c.PostAsJsonAsync("/api/boss/results", new { island = "component-grove", grade = "A", score, seconds = 300 });
            Assert.Equal(HttpStatusCode.Created, ok.StatusCode);
        }
        var board = await _factory.CreateClient().GetFromJsonAsync<List<LeaderRow>>("/api/leaderboard");
        var me = Assert.Single(board!, r => r.Name == "le***");
        Assert.Equal(90, me.BestScore); // best per island, not the sum of attempts
        Assert.Equal(1, me.Bosses);
    }

    [Theory]
    [InlineData("max@example.com", "ma***")]
    [InlineData("a@b.c", "a***")]
    public void Mask_hides_emails(string input, string expected) => Assert.Equal(expected, Endpoints.Mask(input));
}
