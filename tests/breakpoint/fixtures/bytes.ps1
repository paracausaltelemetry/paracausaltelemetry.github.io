$b = [Text.Encoding]::ASCII.GetBytes('hello'); $b.Length; $b -join ' '
[BitConverter]::ToString($b); [Convert]::ToString(5, 2); [Convert]::ToInt32('101', 2); '{0:x2}' -f 171; [Convert]::ToInt32('ff', 16); [byte]200
[char]65; [int][char]'A'
$k = [Text.Encoding]::UTF8.GetBytes('key'); $o = for ($i = 0; $i -lt $b.Length; $i++) { $b[$i] -bxor $k[$i % $k.Length] }; $o -join ' '
[regex]::Matches('a1b22', '\d+') | ForEach-Object { $_.Value }; [regex]::Match('id=42', 'id=(\d+)').Groups[1].Value
$c = @{}; foreach ($x in [byte[]](1, 1, 2)) { $c[[int]$x]++ }; $c[1]; [math]::Round([math]::Log(8, 2), 3)
$e = 0.0; foreach ($n in $c.Values) { $p = $n / 3; $e -= $p * [math]::Log($p, 2) }; '{0:F3}' -f $e
$bytes = New-Object byte[] 3; $bytes[1] = 7; $bytes -join ','; [BitConverter]::ToUInt16([byte[]](1, 2), 0); [BitConverter]::ToInt32([byte[]](1, 2, 0, 0), 0)
