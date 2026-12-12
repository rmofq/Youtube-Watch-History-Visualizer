$ErrorActionPreference = "Stop"

$YtDlpVersion = "2026.07.04"
$ReleaseBase = "https://github.com/yt-dlp/yt-dlp/releases/download/$YtDlpVersion"
$BinariesDir = Join-Path $PSScriptRoot "..\src-tauri\binaries"
$TargetPath = Join-Path $BinariesDir "yt-dlp-x86_64-pc-windows-msvc.exe"
$TempDir = Join-Path $env:TEMP "ywhv-yt-dlp-$YtDlpVersion"

New-Item -ItemType Directory -Force -Path $BinariesDir, $TempDir | Out-Null
$ExePath = Join-Path $TempDir "yt-dlp.exe"
$SumsPath = Join-Path $TempDir "SHA2-256SUMS"

Invoke-WebRequest -Uri "$ReleaseBase/yt-dlp.exe" -OutFile $ExePath
Invoke-WebRequest -Uri "$ReleaseBase/SHA2-256SUMS" -OutFile $SumsPath

$ExpectedHash = $null
foreach ($line in Get-Content -LiteralPath $SumsPath) {
    if ($line -match '^([0-9a-fA-F]{64})\s+\*?yt-dlp\.exe\s*$') {
        $ExpectedHash = $matches[1].ToLowerInvariant()
        break
    }
}
if (-not $ExpectedHash) {
    throw "Could not find yt-dlp.exe checksum in SHA2-256SUMS."
}
$ActualHash = (Get-FileHash -LiteralPath $ExePath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($ActualHash -ne $ExpectedHash) {
    throw "yt-dlp.exe checksum mismatch. Expected $ExpectedHash, got $ActualHash."
}

Copy-Item -LiteralPath $ExePath -Destination $TargetPath -Force
Write-Output "Installed yt-dlp $YtDlpVersion to $TargetPath"
