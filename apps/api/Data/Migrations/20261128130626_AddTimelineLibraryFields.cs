using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChronoSpine.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTimelineLibraryFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CoverFrom",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "CoverTo",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTime>(
                name: "CreatedAt",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<DateOnly>(
                name: "RangeEnd",
                table: "Timelines",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "RangeStart",
                table: "Timelines",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CoverFrom",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "CoverTo",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "CreatedAt",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "RangeEnd",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "RangeStart",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "Timelines");
        }
    }
}
