"abc-12" -notmatch "(\d+)"; $Matches[1]
"zzz" -notmatch "(\d+)"; $Matches[1]
if ("id=7" -notmatch "id=(\d)") { "no" }; "id $($Matches[1])"
@("a1", "b") -notmatch "\d"
