class RuleError : System.Exception { [int]$Line; RuleError([string]$m, [int]$l) : base($m) { $this.Line = $l } }
try { throw [RuleError]::new('bad rule', 7) } catch [RuleError] { "$($_.Exception.Message) at $($_.Exception.Line)"; $_.Exception.GetType().Name }
try { throw [RuleError]::new('again', 1) } catch [System.ArgumentException] { 'no' } catch { "generic $($_.Exception.Message)" }
class Host1 { [ValidateRange(1, 100)][int]$Risk = 1; [ValidateNotNullOrEmpty()][string]$Name = 'x'; [bool]$Up; [datetime]$Seen = '2025-01-02' }
$h = [Host1]::new(); $h.Risk = '40'; $h.Risk + 1; $h.Up; $h.Seen.ToString('yyyy-MM-dd')
try { $h.Risk = 101 } catch { $_.Exception.Message }
try { $h.Nope = 1 } catch { $_.Exception.Message }
try { [Host1]::new(1) } catch { $_.Exception.Message }
$k = [Host1]@{ Name = 'k'; Risk = 9 }; "$($k.Name) $($k.Risk)"; "$k"
class Animal { [string]$Name; Animal([string]$n) { $this.Name = $n } [string] Sound() { return '...' } [string] Speak() { return "$($this.Name) says $($this.Sound())" } }
class Dog : Animal { Dog([string]$n) : base($n) {} [string] Sound() { return 'woof' } }
class Loud : Dog { Loud() : base('loud') {} [string] Sound() { return ([Dog]$this).Sound().ToUpper() } }
@([Animal]::new('a'), [Dog]::new('d')) | ForEach-Object { $_.Speak() }
[Loud]::new() -is [Animal]
class Tree { [string]$Name; [System.Collections.Generic.List[object]]$Kids = [System.Collections.Generic.List[object]]::new(); Tree([string]$n) { $this.Name = $n }
  [Tree] Add([string]$n) { $k = [Tree]::new($n); $this.Kids.Add($k); return $k }
  [int] Count() { $n = 1; foreach ($k in $this.Kids) { $n += $k.Count() }; return $n }
  [string[]] Lines([int]$d) { $out = @(('  ' * $d) + $this.Name); foreach ($k in $this.Kids) { $out += $k.Lines($d + 1) }; return $out } }
$t = [Tree]::new('root'); $a = $t.Add('a'); [void]$a.Add('b'); $null = $t.Add('c'); $t.Count(); $t.Lines(0)
class Counter { static [hashtable]$Seen = @{}; static [void] Hit([string]$k) { [Counter]::Seen[$k] = 1 + [Counter]::Seen[$k] } }
[Counter]::Hit('x'); [Counter]::Hit('x'); [Counter]::Seen['x']
enum Level { Info; Warn; Crit }
foreach ($l in [enum]::GetValues([Level])) { "$l=$([int]$l)" }
function Show-Level { param([Level]$L) switch ($L) { 'Crit' { 'page' } ([Level]::Warn) { 'mail' } default { 'log' } } }
Show-Level Crit; Show-Level Warn; Show-Level 0; [Level]::Crit -eq 'crit'; [Level]::Crit -eq 2
try { [Level]'Nope' } catch { 'bad level' }
@([Level]::Crit, [Level]::Info, [Level]::Warn) | Sort-Object | ForEach-Object { "$_" }
class V { hidden [int]$N; V([int]$n) { $this.N = $n } [V] Plus([V]$o) { return [V]::new($this.N + $o.N) } }
([V]::new(2)).Plus([V]::new(5)).N
class Pair { [string]$Key; [int]$Value }
$ps = @{ b = 2; a = 1 }.GetEnumerator() | ForEach-Object { [Pair]@{ Key = $_.Key; Value = $_.Value } } | Sort-Object Key; $ps.Count; $ps | ConvertTo-Json -Compress; ($ps | Where-Object { $_.Value -gt 1 }).Key
$ps | ForEach-Object { $_.PSObject.Properties.Name -join '+' }
try { [int]::Parse('x') } catch [System.FormatException] { 'format' }
try { Get-Item nope.txt -ErrorAction Stop } catch [System.Management.Automation.ItemNotFoundException] { 'missing' } finally { 'done' }
$x, $y = 'a b' -split ' '; "$y$x"; $x, $y = $y, $x; "$y$x"
class Noisy { [int] Go() { 'lost'; $z = 3; return $z } [string[]] None() { return @() } }
$n = [Noisy]::new(); $n.Go(); $n.None().Count
