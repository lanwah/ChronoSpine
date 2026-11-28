namespace ChronoSpine.Api.Data.Migrations;

[DbContext(typeof(ChronoSpineDbContext))]
[Migration("20261128000000_InitialBaseline")]
public partial class InitialBaseline : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Intentional baseline: EF creates its migration history table, while business schema arrives in phase 1.
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
    }
}
