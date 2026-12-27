# The field names of every Windows event that Observer has a page for, read from
# the event providers of the Windows this runs on, so that a page cannot name a
# field its log does not have. Writes observer/content/events/fields.json, and
# leaves the events there that this Windows does not know (Sysmon, server roles).
#
# One-off, run by hand after adding an event:
#   powershell -ExecutionPolicy Bypass -File scripts/build-event-fields.ps1
$root = Split-Path $PSScriptRoot -Parent
$file = Join-Path $root 'observer/content/events/fields.json'
$known = [ordered]@{}
if (Test-Path $file) {
  $old = Get-Content $file -Raw -Encoding utf8 | ConvertFrom-Json
  foreach ($provider in $old.PSObject.Properties) {
    $known[$provider.Name] = [ordered]@{}
    foreach ($event in $provider.Value.PSObject.Properties) { $known[$provider.Name][$event.Name] = @($event.Value) }
  }
}
$security = 'Microsoft-Windows-Security-Auditing'
$sources = @{}
function Add-Event($provider, $ids) {
  if (-not $sources.ContainsKey($provider)) { $sources[$provider] = @((Get-WinEvent -ListProvider $provider -ErrorAction SilentlyContinue).Events) }
  if (-not $known[$provider]) { $known[$provider] = [ordered]@{} }
  foreach ($id in $ids) {
    # Older providers keep flags in the top half of the number.
    $latest = $sources[$provider] | Where-Object { $_ -and ($_.Id -band 0xFFFF) -eq [int]$id } | Sort-Object Version | Select-Object -Last 1
    if (-not $latest) { continue }
    $names = [regex]::Matches($latest.Template, '<data name="([^"]+)"') | ForEach-Object { $_.Groups[1].Value } | Where-Object { $_ -notin '__binLength', 'BinaryData' }
    # AppLocker leaves "Buffer" off when it writes the record.
    if ($provider -eq 'Microsoft-Windows-AppLocker') { $names = $names -replace 'Buffer$' }
    $known[$provider][$id] = @($names)
  }
}
foreach ($page in Get-ChildItem (Join-Path $root 'observer/content/events') -Filter *.md) {
  $text = (Get-Content $page.FullName -Raw -Encoding utf8) -replace "`r", ''
  foreach ($block in ($text -split '(?m)^(?=## )' | Select-Object -Skip 1)) {
    $ids = [regex]::Match($block, '(?m)^ids: (.+)$').Groups[1].Value -split ',\s*'
    $log = [regex]::Match($block, '(?m)^### Logged\n(.+)$').Groups[1].Value -split ' \| '
    # In the Security log the second part is an audit setting, except for the few other programs that write there.
    $provider = if ($log[0] -eq 'Security' -and $log[1] -notin 'Microsoft-Windows-Eventlog', 'AD FS Auditing') { $security } else { $log[1] }
    if (-not $provider) { continue }
    Add-Event $provider $ids
    # A page about another log may also search the copies in the Security log.
    if ($provider -notin $security, 'Microsoft-Windows-Eventlog') { Add-Event $security ($ids | Where-Object { [int]$_ -ge 4608 -and [int]$_ -le 6424 }) }
  }
}
$lines = foreach ($provider in ($known.Keys | Sort-Object)) {
  $events = foreach ($id in ($known[$provider].Keys | Sort-Object { [int]$_ })) { '    "{0}": [{1}]' -f $id, (($known[$provider][$id] | ForEach-Object { '"' + $_ + '"' }) -join ', ') }
  "  `"$provider`": {`n" + ($events -join ",`n") + "`n  }"
}
[IO.File]::WriteAllText($file, "{`n" + ($lines -join ",`n") + "`n}`n", (New-Object Text.UTF8Encoding $false))
"Event fields: $(($known.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum) events."
