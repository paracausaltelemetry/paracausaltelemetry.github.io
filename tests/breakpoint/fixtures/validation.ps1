function Set-Rule {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)]
        [ValidateNotNullOrEmpty()]
        [string]$Name,
        [ValidateSet('Allow', 'Block')]
        [string]$Action = 'Block',
        [ValidateRange(1, 65535)]
        [int]$Port = 443,
        [ValidatePattern('^\d+\.\d+$')]
        [string]$Net,
        [ValidateScript({ $_ -like 'x*' })]
        [string]$Tag
    )
    "$Name $Action $Port $Net $Tag"
}
Set-Rule -Name a -Action allow -Net 1.2 -Tag x1
foreach ($t in @(@{ Name = '' }, @{ Name = 'a'; Action = 'Drop' }, @{ Name = 'a'; Port = 0 }, @{ Name = 'a'; Port = 70000 }, @{ Name = 'a'; Net = 'z' })) {
    try { Set-Rule @t } catch { $_.Exception.Message }
}
try { Set-Rule -Name a -Tag b } catch { 'script' }
function Get-Kind { param([Parameter(ValueFromPipeline = $true)]$Item) process { if ($Item -is [string]) { "text $Item" } elseif ($Item -is [int]) { "int $Item" } } }
'a', 5 | Get-Kind
class Node { [string]$Name; [Node]$Next; Node([string]$n) { $this.Name = $n } }
$a = [Node]::new('a'); $a.Next = [Node]::new('b'); $a.Next.Name; $null -eq $a.Next.Next
class Stack2 { hidden [System.Collections.Generic.List[int]]$Items = [System.Collections.Generic.List[int]]::new()
    [void] Push([int]$v) { $this.Items.Add($v) }
    [int] Pop() { if ($this.Items.Count -eq 0) { throw [System.InvalidOperationException]::new('stack is empty') } $v = $this.Items[$this.Items.Count - 1]; $this.Items.RemoveAt($this.Items.Count - 1); return $v } }
$s = [Stack2]::new(); $s.Push(4); $s.Push(6); $s.Pop() + $s.Pop()
try { $s.Pop() } catch [System.InvalidOperationException] { $_.Exception.Message }
$list = @([pscustomobject]@{ A = 1; B = 'x' }, [pscustomobject]@{ A = 2; B = 'y' }); ($list | Where-Object A -gt 1).B; ($list | ConvertTo-Json -Compress)
$m = @{ add = { param($a, $b) $a + $b }; neg = { param($a) -$a } }; & $m['add'] 2 3; & $m.neg 4
