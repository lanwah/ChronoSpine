using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChronoSpine.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddIngestPipelineScaffold : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "IngestCandidates",
                columns: table => new
                {
                    Id = table.Column<string>(type: "TEXT", nullable: false),
                    TimelineId = table.Column<string>(type: "TEXT", nullable: false),
                    SourceUrl = table.Column<string>(type: "TEXT", nullable: false),
                    SourceType = table.Column<string>(type: "TEXT", nullable: false),
                    PublishedAtRaw = table.Column<string>(type: "TEXT", nullable: true),
                    PublishedAtNormalized = table.Column<DateTime>(type: "TEXT", nullable: true),
                    ProposedTitle = table.Column<string>(type: "TEXT", nullable: true),
                    ProposedSummary = table.Column<string>(type: "TEXT", nullable: true),
                    ProposedDescription = table.Column<string>(type: "TEXT", nullable: true),
                    ProposedTagsJson = table.Column<string>(type: "TEXT", nullable: false),
                    EvidenceJson = table.Column<string>(type: "TEXT", nullable: false),
                    Confidence = table.Column<double>(type: "REAL", nullable: false),
                    ExtractionVersion = table.Column<string>(type: "TEXT", nullable: false),
                    DedupeFingerprint = table.Column<string>(type: "TEXT", nullable: true),
                    IngestStatus = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedNodeId = table.Column<string>(type: "TEXT", nullable: true),
                    PayloadJson = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IngestCandidates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_IngestCandidates_Timelines_TimelineId",
                        column: x => x.TimelineId,
                        principalTable: "Timelines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "IngestJobs",
                columns: table => new
                {
                    Id = table.Column<string>(type: "TEXT", nullable: false),
                    OwnerId = table.Column<string>(type: "TEXT", nullable: false),
                    TimelineId = table.Column<string>(type: "TEXT", nullable: false),
                    OfficialSiteUrl = table.Column<string>(type: "TEXT", nullable: false),
                    Status = table.Column<string>(type: "TEXT", nullable: false),
                    MaxPages = table.Column<int>(type: "INTEGER", nullable: false),
                    CandidateCount = table.Column<int>(type: "INTEGER", nullable: false),
                    MetricsJson = table.Column<string>(type: "TEXT", nullable: false),
                    ErrorMessage = table.Column<string>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IngestJobs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_IngestJobs_Timelines_TimelineId",
                        column: x => x.TimelineId,
                        principalTable: "Timelines",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_IngestCandidates_DedupeFingerprint",
                table: "IngestCandidates",
                column: "DedupeFingerprint");

            migrationBuilder.CreateIndex(
                name: "IX_IngestCandidates_TimelineId_IngestStatus_CreatedAt",
                table: "IngestCandidates",
                columns: new[] { "TimelineId", "IngestStatus", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_IngestJobs_OwnerId",
                table: "IngestJobs",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_IngestJobs_TimelineId_Status_CreatedAt",
                table: "IngestJobs",
                columns: new[] { "TimelineId", "Status", "CreatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "IngestCandidates");

            migrationBuilder.DropTable(
                name: "IngestJobs");
        }
    }
}
