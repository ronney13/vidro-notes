param(
  [string]$Targets = 'nsis,msi'
)

# Builds the Windows installers into an ASCII-only staging folder and copies
# the artifacts into dist/.
#
# Why the staging folder: electron-builder's NSIS step runs the freshly built
# installer to extract its uninstaller. If the project path contains non-ASCII
# characters (for example "Projeto Padrão"), that spawn fails with
# "spawn UNKNOWN" on Windows. Building under %LOCALAPPDATA%\Temp avoids it.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$outDir = Join-Path $env:LOCALAPPDATA 'Temp\vidro-dist'
New-Item -ItemType Directory -Force $outDir | Out-Null

npm run icons
if ($LASTEXITCODE -ne 0) { throw 'Icon generation failed.' }
npm run build:renderer
if ($LASTEXITCODE -ne 0) { throw 'Renderer build failed.' }

$targetList = $Targets.Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ }
npx electron-builder --win @targetList "--config.directories.output=$outDir"
if ($LASTEXITCODE -ne 0) { throw 'electron-builder failed.' }

$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
Copy-Item (Join-Path $outDir "Vidro-Notes-$version-*.exe"), (Join-Path $outDir "Vidro-Notes-$version-*.msi"), (Join-Path $outDir "Vidro-Notes-$version-*.exe.blockmap"), (Join-Path $outDir 'latest.yml') $dist -Force -ErrorAction SilentlyContinue
Get-ChildItem $dist | Where-Object { $_.Name -match "Vidro-Notes-$version.*\.(exe|msi)$" } |
  Select-Object Name, @{ N = 'SizeMB'; E = { [math]::Round($_.Length / 1MB, 1) } }
