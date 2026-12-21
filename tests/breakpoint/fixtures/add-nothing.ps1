$a = @()
$a += "reset: " -split " " | Select-Object -Skip 1 | Where-Object { $_ }
"after nothing: $($a.Count)"
$a += "x", "y" | Where-Object { $_ -eq "y" }
"after one: $($a.Count) $($a -join ',')"
$a += $null
"after null: $($a.Count)"
$n = 5
$n += @() | Where-Object { $_ }
"number: $n"
$s = "a"
$s += 1, 2 | Where-Object { $_ -gt 5 }
"string: [$s]"
