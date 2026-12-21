class Queue2 { hidden [System.Collections.Queue]$Q = [System.Collections.Queue]::new(); [void] Add([string]$x) { $this.Q.Enqueue($x) } [string] Next() { return $this.Q.Dequeue() } [int] Size() { return $this.Q.Count } }
$q = [Queue2]::new(); 'a', 'b' | ForEach-Object { $q.Add($_) }; $q.Next(); $q.Size()
$set = [System.Collections.Generic.HashSet[string]]::new(); foreach ($x in 'a', 'b', 'a') { if (-not $set.Add($x)) { "dup $x" } }; $set.Count
$d = [System.Collections.Generic.Dictionary[string, int]]::new(); $d['a'] = 1; $d.Add('b', 2); $d.ContainsKey('a'); $d.Count
$sb = [System.Text.StringBuilder]::new(); [void]$sb.Append('ab').Append('c'); $sb.ToString(); $sb.Length
function Get-Shape { [CmdletBinding()] param([Parameter(ValueFromPipelineByPropertyName)][string]$Name, [Parameter(ValueFromPipelineByPropertyName)][int]$Size = 1) process { "$Name=$Size" } }
[pscustomobject]@{ Name = 'a'; Size = 3 }, [pscustomobject]@{ Name = 'b'; Size = 4 } | Get-Shape
function Test-It { param([int[]]$Nums, [string]$Label = 'n') $t = 0; foreach ($n in $Nums) { $t += $n }; "$Label $t $($PSBoundParameters.Count)" }
Test-It 1, 2, 3; Test-It -Label z -Nums 4, 5
$t = 'one two'; $r = $t.ToCharArray(); [array]::Reverse($r); -join $r
[regex]::Matches('a1b22', '\d+') | ForEach-Object { $_.Value }; [regex]::Replace('a-b', '-', '+')
$counts = @{}; 'aabbbc'.ToCharArray() | ForEach-Object { $counts["$_"]++ }; $counts.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "$($_.Key):$($_.Value)" }
$g = 'x', 'y', 'x' | Group-Object; ($g | Sort-Object Count -Descending)[0].Name
[math]::Round(3.14159, 2); [math]::Log(8, 2); 10 / 4; [int](7 / 2); 17 % 5
$matrix = @(@(1, 2), @(3, 4)); $matrix[1][0]; $matrix.Count; $e = @(); $e += 1; $e += , @(2, 3); $e.Count
$s = 'abcabc'; $s.IndexOf('c'); $s.LastIndexOf('c'); $s -creplace 'A', 'z'; $s.Remove(1, 2); $s.Insert(1, '-')
function Bin { param([int[]]$A, [int]$T) $lo = 0; $hi = $A.Count - 1; while ($lo -le $hi) { $m = [math]::Floor(($lo + $hi) / 2); if ($A[$m] -eq $T) { return $m } if ($A[$m] -lt $T) { $lo = $m + 1 } else { $hi = $m - 1 } } return -1 }
Bin -A (1, 3, 5, 7, 9) -T 7; Bin -A 1, 3 -T 4
function Rec($d) { foreach ($k in $d.Keys | Sort-Object) { if ($d[$k] -is [hashtable]) { Rec $d[$k] } else { "$k=$($d[$k])" } } }
Rec @{ a = 1; b = @{ c = 2; d = @{ e = 3 } } }
$ErrorActionPreference = 'Stop'; function Risky { throw [System.InvalidOperationException]::new('no') }
try { Risky } catch [System.InvalidOperationException] { "io: $($_.Exception.Message)" }
$f = { param($n) if ($n -lt 2) { $n } else { (& $f ($n - 1)) + (& $f ($n - 2)) } }; & $f 10
[Convert]::ToInt32('1f', 16); [Convert]::ToString(10, 2).PadLeft(8, '0')
"{0:N0} {1,5}|{2,-5}|" -f 12345, 'r', 'l'
$o = [pscustomobject]@{ A = 1 }; $o.A += 4; $o.A; $h = @{ L = @() }; $h.L += 'x'; $h.L.Count; $h.Missing -eq $null
$text = @"
multi $($o.A)
line
"@
$text.Split("`n").Count; $text -split "`r?`n" | Select-Object -First 1
