$none = 1..3 | Where-Object { $_ -gt 9 }
$none | ForEach-Object { "none: $_" }
"count $($none.Count)"
$null | ForEach-Object { "null once" }
$n = $null
$n | ForEach-Object { "variable once" }
$one = "web01", "db01" | Where-Object { $_ -like "w*" }
"$($one.Count) $($one[0])"
$five = 5; $five.Count; $true.Count
$none = "x"; $none | ForEach-Object { "now $_" }
@($none).Count
"$($null.Count)"
