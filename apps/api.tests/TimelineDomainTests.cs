using System.Text.Json;

public class TimelineDomainTests
{
    [Fact]
    public void Sample_timeline_json_exists_at_repo_design_path()
    {
        var root = FindRepoRoot();
        var path = Path.Combine(root, "design", "model", "sample-timeline.json");
        Assert.True(File.Exists(path), $"Missing seed file: {path}");

        using var doc = JsonDocument.Parse(File.ReadAllText(path));
        var nodes = doc.RootElement.GetProperty("nodes");
        Assert.True(nodes.GetArrayLength() >= 10);

        var timeline = doc.RootElement.GetProperty("timeline");
        Assert.True(timeline.TryGetProperty("coverGradient", out var gradient));
        Assert.Equal(JsonValueKind.Array, gradient.ValueKind);
        Assert.True(gradient.GetArrayLength() >= 2);
    }

    [Fact]
    public void Timeline_input_requires_title_shape()
    {
        var input = new TimelineInput("产品里程碑", "简介", "#0d9488", "#1e3a5f", new DateOnly(2024, 1, 1), null, "private");
        Assert.Equal("产品里程碑", input.Title);
        Assert.Equal(new DateOnly(2024, 1, 1), input.RangeStart);
        Assert.Null(input.RangeEnd);
        Assert.Equal("private", input.Visibility);
    }

    [Fact]
    public void User_defaults_have_id_and_empty_email()
    {
        var user = new ChronoSpine.Api.Data.User();
        Assert.False(string.IsNullOrWhiteSpace(user.Id));
        Assert.Equal("", user.Email);
    }

    [Fact]
    public void Timeline_defaults_to_private_visibility()
    {
        var timeline = new ChronoSpine.Api.Data.Timeline();
        Assert.Equal("private", timeline.Visibility);
    }

    [Fact]
    public void Reorder_input_defaults_to_direction_string()
    {
        var input = new ReorderInput("up");
        Assert.Equal("up", input.Direction);
    }

    [Fact]
    public void Phase_input_requires_name_field()
    {
        var input = new PhaseInput("模型发布", null);
        Assert.Equal("模型发布", input.Name);
        Assert.Null(input.ColorToken);
    }

    [Fact]
    public void ShareLink_defaults_to_readonly_without_expiry()
    {
        var link = new ChronoSpine.Api.Data.ShareLink
        {
            TimelineId = "tl-1",
            Token = "demo-token",
        };
        Assert.True(link.ReadOnly);
        Assert.Null(link.ExpiresAt);
        Assert.False(string.IsNullOrWhiteSpace(link.Id));
    }

    static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "design", "model", "sample-timeline.json")))
                return dir.FullName;
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Could not locate repository root with design/model/sample-timeline.json");
    }
}
