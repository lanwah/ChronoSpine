[CmdletBinding()]
param()

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$projectPath = Join-Path $repositoryRoot "apps\api\ChronoSpine.Api.csproj"

if (-not (Test-Path -LiteralPath $projectPath)) {
    throw "API project was not found: $projectPath"
}

if (Test-NetConnection -ComputerName "127.0.0.1" -Port 5154 -InformationLevel Quiet -WarningAction SilentlyContinue) {
    Write-Error "Port 5154 is already in use. Stop the existing ChronoSpine API or open http://localhost:5154/health to use it."
    exit 1
}

Set-Location -LiteralPath $repositoryRoot
Write-Host "Starting ChronoSpine API at http://localhost:5154 ..." -ForegroundColor Cyan
& dotnet run --project $projectPath
exit $LASTEXITCODE
