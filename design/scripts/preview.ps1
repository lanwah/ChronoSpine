# Start design/ static preview over HTTP (avoid file:// in Cursor browser).
# Encoding: ASCII-safe strings so Windows PowerShell 5.x parses without UTF-8 BOM.
$ErrorActionPreference = "Stop"
$DesignRoot = Split-Path -Parent $PSScriptRoot
$Port = 8765

Write-Host "Serving: $DesignRoot"
Write-Host "Open: http://localhost:$Port/index.html"
Write-Host "Press Ctrl+C to stop."

Set-Location $DesignRoot

if (Get-Command py -ErrorAction SilentlyContinue) {
  & py -3 -m http.server $Port
  exit $LASTEXITCODE
}

foreach ($name in @("python3", "python")) {
  if (Get-Command $name -ErrorAction SilentlyContinue) {
    & $name -m http.server $Port
    exit $LASTEXITCODE
  }
}

if (Get-Command npx -ErrorAction SilentlyContinue) {
  & npx --yes serve -l $Port .
  exit $LASTEXITCODE
}

Write-Error "Neither Python nor Node/npx found. Install one and retry."
