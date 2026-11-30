using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChronoSpine.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddIngestSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "IngestSessions",
                columns: table => new
                {
                    Id = table.Column<string>(type: "TEXT", nullable: false),
                    OwnerId = table.Column<string>(type: "TEXT", nullable: false),
                    TimelineId = table.Column<string>(type: "TEXT", nullable: false),
                    Topic = table.Column<string>(type: "TEXT", nullable: true),
                    Status = table.Column<string>(type: "TEXT", nullable: false),
                    MessagesJson = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IngestSessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_IngestSessions_Timelines_TimelineId",
                        column: x => x.TimelineId,
                        principalTable: "Timelines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_IngestSessions_OwnerId",
                table: "IngestSessions",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_IngestSessions_TimelineId_Status_UpdatedAt",
                table: "IngestSessions",
                columns: new[] { "TimelineId", "Status", "UpdatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "IngestSessions");
        }
    }
}
