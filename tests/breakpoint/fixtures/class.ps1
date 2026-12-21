class Alert {
    [string]$HostName
    [int]$Score = 5
    static [int]$Count = 0
    hidden [string]$Note = 'x'
    Alert([string]$h, [int]$s) { $this.HostName = $h; $this.Score = $s; [Alert]::Count++ }
    Alert([string]$h) { $this.HostName = $h; [Alert]::Count++ }
    [string] Level() { if ($this.Score -ge 70) { return 'High' } elseif ($this.Score -ge 40) { return 'Medium' } return 'Low' }
    [void] Raise([int]$by) { $this.Score += $by }
    static [Alert] Parse([string]$line) { $p = $line -split ','; return [Alert]::new($p[0], [int]$p[1]) }
    [string] ToString() { return "$($this.HostName) [$($this.Level())]" }
}
$a = [Alert]::new('web01', 80); $b = [Alert]::Parse('db01,30'); $c = New-Object Alert 'x01'
"$a"; "$b"; $c.Score; $b.Raise(20); $b.Level(); [Alert]::Count
@($a, $b, $c) | Sort-Object Score -Descending | ForEach-Object { "{0,-6}{1,4}" -f $_.HostName, $_.Score }
$a -is [Alert]; $a.GetType().Name
class Check {
    [string]$Name
    Check([string]$n) { $this.Name = $n }
    [string] Describe() { return "base $($this.Name)" }
    [bool] Match([string]$x) { throw 'not implemented' }
}
class Child : Check {
    [int]$Port
    Child([string]$n, [int]$p) : base($n) { $this.Port = $p }
    [string] Describe() { return ([Check]$this).Describe() + ":$($this.Port)" }
    [bool] Match([string]$x) { return $x -eq $this.Name }
}
$k = [Child]::new('k', 22); $k.Name; $k.Match('k'); $k -is [Check]; $k.Describe()
try { ([Check]::new('q')).Match('z') } catch { "caught: $($_.Exception.Message)" }
enum Sev { Low = 1; Medium; High = 5 }
[Sev]::Medium; [int][Sev]::High; [Sev]'Low'; ([Sev]::High -gt [Sev]::Low); [enum]::GetNames([Sev]) -join ','
"$([Sev]::High)"; ([Sev]5).ToString()
class Bag { [System.Collections.ArrayList]$Items = @(); [hashtable]$Map = @{}; [string[]]$Tags = @(); [Sev]$Sev = [Sev]::Low
  [void] Add([string]$x) { $this.Items.Add($x); $this.Map[$x] = 1; $this.Tags += $x } [int] Size() { return $this.Items.Count } }
$g = [Bag]::new(); $g.Add('p'); $g.Add('q'); $g.Size(); $g.Map.Count; $g.Tags -join ','; $g.Sev
