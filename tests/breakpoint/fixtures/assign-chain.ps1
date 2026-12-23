# One value into several variables, and a value on the next line.
$a = $b = 5
"$a $b"
$total = $count = 0
$total += 3
"$total $count"
$x =
  'next line'
$x
$h = @{ a = 1; b = 2 }
$h.a = $h.c = 9
($h.Keys | Sort-Object | ForEach-Object { "$_=$($h[$_])" }) -join ' '
$list = $copy = 1, 2, 3
$list += 4
"$($list.Count) $($copy.Count)"
$p = $q = 1..3 | Where-Object { $_ -gt 1 }
"$p / $q"
