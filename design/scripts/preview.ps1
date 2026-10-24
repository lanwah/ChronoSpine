# 启动 design/ 静态预览（ES module 需 HTTP，勿用 file://）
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

Write-Error "未找到 Python 或 Node/npx。请安装其一后重试。"
