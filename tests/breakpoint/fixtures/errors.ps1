function Half { 'one'; 'two'; throw 'stop' }
try { Half } catch { "c $_" }
try { Half | ForEach-Object { "got $_" } } catch { "c $_" }
try { $x = Half } catch { "x is '$x'" }
try { "in string $(Half)" } catch { 'string lost' }
function Outer2 { 'start'; Half; 'never' }
try { Outer2 } catch { 'outer' }
function Again { try { throw 'first' } catch { 'seen'; throw } }
try { Again } catch { "again: $($_.Exception.Message)" }
function Echo2($v) { "e $v" }
try { Echo2 (Half) } catch { 'arg lost' }
$n = 5; $add = { param($x) $x + $n }.GetNewClosure(); $n = 100; & $add 1
$h = @{ 1 = 'a'; 'k' = 'b' }; $h[1]; $h.ContainsKey(1); $h.ContainsKey('1'); $h.k
foreach ($i in 1..3) { if ($i -eq 2) { continue }; "i$i" }
function Early { foreach ($i in 1..5) { if ($i -eq 3) { return "found $i" } }; 'not here' }
Early
$r = if ($true) { 'yes' } else { 'no' }; $r
$list = 1..5 | Where-Object { $_ % 2 } | ForEach-Object { $_ * 10 }; $list -join ','
