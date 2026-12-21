function Get-Risk { [CmdletBinding()] param([Parameter(Mandatory)][string]$Name, [ValidateRange(1,65535)][int]$Port = 80, [ValidateSet('tcp','udp')][string]$Proto = 'tcp', [switch]$Quiet)
  if ($Quiet) { return 'quiet' }; "$Name/$Port/$Proto" }
Get-Risk -Name a; Get-Risk a 22 udp; Get-Risk a -Quiet
try { Get-Risk a 70000 } catch { 'range' }
function Add-One { param([Parameter(ValueFromPipeline)][int]$n) begin { $t = 0 } process { $t += $n; $n + 1 } end { "sum $t" } }
1, 2, 3 | Add-One
function Fact([int]$n) { if ($n -le 1) { return 1 } return $n * (Fact ($n - 1)) }
Fact 6
try { throw 'boom' } catch { "c: $_" } finally { 'fin' }
try { [int]'x' } catch [System.InvalidCastException] { 'cast' } catch { 'other' }
try { 1 / 0 } catch { $_.Exception.GetType().Name }
try { throw [System.ArgumentException]::new('bad arg') } catch [System.ArgumentException] { $_.Exception.Message }
switch (5) { { $_ -gt 3 } { 'big' } 5 { 'five' } default { 'd' } }
switch -Regex ('abc123') { '^\d' { 'num' } '^[a-z]+(\d+)$' { "m $($Matches[1])" } }
switch -Wildcard ('abc') { 'a*' { 'a'; break } '*c' { 'c' } }
$i = 0; do { $i++ } while ($i -lt 3); $i; for ($j = 0; $j -lt 5; $j++) { if ($j -eq 1) { continue }; if ($j -eq 3) { break }; $j }
$i = 5; do { $i-- } until ($i -le 2); $i; while ($i) { $i-- }; $i
$h = [ordered]@{ a = 1; b = 2 }; $h['c'] = 3; $h.Keys -join ','; $h.Remove('a'); $h.Count; foreach ($e in $h.GetEnumerator()) { "$($e.Key)=$($e.Value)" }
$o = [pscustomobject]@{ N = 'x'; V = 2 }; $o | Add-Member -NotePropertyName Z -NotePropertyValue 9; "$($o.N) $($o.Z)"; $o.PSObject.Properties.Name -join ','
$l = [System.Collections.Generic.List[string]]::new(); $l.Add('a'); $l.Add('b'); $l.Count; $l -join '|'; $l.Contains('a')
$s = [System.Collections.Stack]::new(); $s.Push(1); $s.Push(2); $s.Pop(); $s.Count; $q = [System.Collections.Queue]::new(); $q.Enqueue('x'); $q.Enqueue('y'); $q.Dequeue()
$a, $b = 1, 2; "$a$b"; $sb = { param($x) $x * 2 }; & $sb 4; $sb.Invoke(5)
$sp = @{ Name = 'sp'; Port = 443 }; Get-Risk @sp
1..5 | Measure-Object -Sum -Average -Maximum | ForEach-Object { "$($_.Sum) $($_.Average) $($_.Maximum)" }
(1..10)[2..4] -join ' '; @(1,2,3)[-1]; 7 % 3; [math]::Floor(7/2); [math]::Pow(2,8); 5 -band 3; 5 -bxor 3; 1 -shl 4; -bnot 5; 0xff; '{0:X2} {1:N2} {2:D4}' -f 255, 3.14159, 7
function Outer { $x = 1; function Inner { $script:g = 7; $x + 1 }; Inner }; Outer; $g
$hs = [System.Collections.Generic.HashSet[string]]::new(); $hs.Add('a'); $hs.Add('a'); $hs.Count
'a,b;c' -split '[,;]' -join '-'; 'abc'.Substring(1, 2); 'abc'.IndexOf('c'); 'a.b'.Replace('.', '[.]'); 'abc'.ToCharArray() -join ' '; 'abc'[-1..-3] -join ''; ' x '.Trim(); 'x'.PadLeft(3, '0')
