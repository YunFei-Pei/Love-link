$enc = New-Object System.Text.UTF8Encoding($false)

function Remove-Blocks($path, $starts, $endPattern) {
  $text = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  $lines = $text -split "`r?`n"
  $keep = New-Object System.Collections.Generic.List[string]
  $i = 0
  $removed = 0
  while ($i -lt $lines.Count) {
    $t = $lines[$i].Trim()
    $isStart = $false
    foreach ($s in $starts) { if ($t -eq $s) { $isStart = $true; break } }
    if ($isStart) {
      # skip until line equal to endPattern (exclusive) or EOF
      while ($i -lt $lines.Count -and $lines[$i].Trim() -ne $endPattern) { $i++; $removed++ }
      continue
    }
    $keep.Add($lines[$i])
    $i++
  }
  [System.IO.File]::WriteAllText($path, ($keep -join $nl), $enc)
  Write-Output ("$path removed=" + $removed)
}

# apps.css: music section (stops at stickers section header), then music fullscreen (to EOF)
Remove-Blocks 'css\apps.css' @('/* ============ music ============ */') '/* ============ stickers app / data ============ */'
$text = [System.IO.File]::ReadAllText('css\apps.css', [System.Text.Encoding]::UTF8)
$nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
$lines = $text -split "`r?`n"
$idx = -1
for ($i = 0; $i -lt $lines.Count; $i++) { if ($lines[$i].Trim() -eq '/* ============ music fullscreen ============ */') { $idx = $i; break } }
if ($idx -ge 0) {
  $new = $lines[0..($idx-1)]
  [System.IO.File]::WriteAllText('css\apps.css', ($new -join $nl), $enc)
  Write-Output ("apps.css fullscreen removed=" + ($lines.Count - $idx))
}

# chat.css: #chatMusicChip block through musicPulse keyframes
Remove-Blocks 'css\chat.css' @('#chatMusicChip{width:auto!important;padding:0 10px;border-radius:99px;display:flex;gap:5px;color:var(--green)}') '.chat-body{position:relative;flex:1;min-height:0;z-index:2}'

# screens.css: profile-grid through profile-add .ico (stops at entry-list)
Remove-Blocks 'css\screens.css' @('.profile-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:11px}') '.entry-list{'
