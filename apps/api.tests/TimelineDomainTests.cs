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
    }

    [Fact]
    public void Reorder_input_defaults_to_direction_string()
    {
        var input = new ReorderInput("up");
        Assert.Equal("up", input.Direction);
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
