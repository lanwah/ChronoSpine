namespace ChronoSpine.Api.Data.Migrations;

[DbContext(typeof(ChronoSpineDbContext))]
public partial class ChronoSpineDbContextModelSnapshot : ModelSnapshot
{
    protected override void BuildModel(ModelBuilder modelBuilder)
    {
        modelBuilder.HasAnnotation("ProductVersion", "10.0.0");
    }
}
