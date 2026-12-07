$root = "C:\\Users\\DELL 5550\\Documents\\默认项目"
$zip = "C:\\Users\\DELL 5550\\Documents\\默认项目\\Love-Link-source-20261205b.zip"
if (Test-Path $zip) { Remove-Item -LiteralPath $zip -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  foreach ($f in @(
    "index.html","sw.js",
    "css\\base.css","css\\chat.css","css\\screens.css","css\\apps.css",
    "js\\core.js","js\\chat.js","js\\cards.js","js\\profile.js","js\\mail.js",
    "js\\together.js","js\\music.js","js\\hub.js","js\\apps.js","js\\main.js",
    "tools\\serve.ps1","tools\\rm-block.ps1"
  )) {
    $p = Join-Path $root $f
    if (-not (Test-Path -LiteralPath $p)) { Write-Output "MISSING $f"; continue }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $p, ($f -replace '\\','/')) | Out-Null
  }
} finally { $z.Dispose() }
Write-Output ("size=" + (Get-Item -LiteralPath $zip).Length)
$z2 = [System.IO.Compression.ZipFile]::OpenRead($zip)
try { Write-Output ("entries=" + $z2.Entries.Count) } finally { $z2.Dispose() }