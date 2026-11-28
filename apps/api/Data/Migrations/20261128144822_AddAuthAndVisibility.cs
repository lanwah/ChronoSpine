using System;
using ChronoSpine.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChronoSpine.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddAuthAndVisibility : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<string>(type: "TEXT", nullable: false),
                    Email = table.Column<string>(type: "TEXT", nullable: false),
                    PasswordHash = table.Column<string>(type: "TEXT", nullable: false),
                    DisplayName = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            var hasher = new PasswordHasher<User>();
            var hash = hasher.HashPassword(new User { Id = "user-demo" }, "Demo123!");
            var hashSql = hash.Replace("'", "''");
            migrationBuilder.Sql($"""
                INSERT INTO Users (Id, Email, PasswordHash, DisplayName, CreatedAt)
                VALUES ('user-demo', 'demo@chronospine.local', '{hashSql}', 'Demo', '2026-11-28 00:00:00');
                """);

            migrationBuilder.AddColumn<string>(
                name: "OwnerId",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: "user-demo");

            migrationBuilder.AddColumn<string>(
                name: "Visibility",
                table: "Timelines",
                type: "TEXT",
                nullable: false,
                defaultValue: "private");

            migrationBuilder.Sql("""
                UPDATE Timelines SET OwnerId = 'user-demo' WHERE OwnerId IS NULL OR OwnerId = '';
                UPDATE Timelines SET Visibility = 'private' WHERE Visibility IS NULL OR Visibility = '';
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Timelines_OwnerId",
                table: "Timelines",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Timelines_Users_OwnerId",
                table: "Timelines",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Timelines_Users_OwnerId",
                table: "Timelines");

            migrationBuilder.DropTable(
                name: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Timelines_OwnerId",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "OwnerId",
                table: "Timelines");

            migrationBuilder.DropColumn(
                name: "Visibility",
                table: "Timelines");
        }
    }
}
