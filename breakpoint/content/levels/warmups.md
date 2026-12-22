@@@ level wu-01
title: Top to bottom
lang: python
kind: predict
act: 1
concepts: print(), variables
read: python-basics

## solution

```python solution
alerts = 3
print("alerts")
print(alerts)
alerts = 5
print(alerts)
```

## hints

- Quotes make text. Without quotes, it is a variable.
- Python runs the lines in order, so `alerts` is still 3 at the second `print()`.
- There are three `print()` lines, so there are three lines of output.

## debrief

`"alerts"` is only a word. `alerts` is the box with a number in it, and a new value replaces the old one.

@@@ level wu-02
title: One line at a time
lang: python
kind: order
act: 1
concepts: input(), order of lines
read: python-input

## brief

Put the lines in order. The script reads a size in GB, doubles it, and prints `Order 40 GB`.

## files

```stdin
20
```

## solution

```python solution
size = int(input())
double = size * 2
print(f"Order {double} GB")
```

## hints

- A variable must be made before a line can use it.
- Read the number first. You cannot double what you do not have.

## debrief

Almost every script has this shape: read something, work something out, print the answer.

@@@ level wu-03
title: Fill the braces
lang: python
kind: fill
act: 1
concepts: f-strings
read: python-basics

## brief

Replace each `____` so the script prints:

```text
db02 has 7 alerts
```

## starter

```python starter
host = "db02"
count = 7
print(f"{____} has {____} alerts")
```

## solution

```python solution
host = "db02"
count = 7
print(f"{host} has {count} alerts")
```

## hints

- Each gap is the name of a variable.
- The first one is `host`.

## debrief

The `f` before the quote tells Python to look inside the curly brackets.

## check

- case main: Prints the sentence
- require /\{\s*count\s*\}/: Use the variable count, not the number.

@@@ level wu-04
title: Text or number?
lang: python
kind: predict
act: 1
concepts: strings, integers
read: python-basics, python-input

## solution

```python solution
a = "2"
b = 2
print(a * 3)
print(b * 3)
print(a + a)
```

## hints

- `a` is text, because of the quotes. `b` is a number.
- Text times 3 is the same text three times.
- `+` joins two pieces of text together.

## debrief

`222`, not 6. This is why you turn typed input into a number with `int()` before you do any sums with it.

@@@ level wu-05
title: Which branch?
lang: python
kind: predict
act: 1
concepts: if, elif, else
read: python-if

## solution

```python solution
score = 7
if score > 8:
    print("critical")
elif score > 5:
    print("high")
elif score > 3:
    print("medium")
print("done")
```

## hints

- Python stops at the first test that is true.
- 7 is more than 3 as well, but that test is never reached.
- The last line is not indented, so it always runs.

## debrief

Only one branch of an `if` and its `elif`s can run, however many of the tests would be true.

@@@ level wu-06
title: Count the failures
lang: python
kind: order
act: 1
concepts: loops, counters
read: python-loops

## brief

Put the lines in order. The script counts how many times `fail` is in the list, then prints `2 failures`.

## solution

```python solution
results = ["ok", "fail", "ok", "fail"]
count = 0
for result in results:
    if result == "fail":
        count += 1
print(f"{count} failures")
```

## hints

- The spaces are a clue: each indented line belongs under a line that ends with a colon.
- The counter starts at 0 before the loop.
- The `print()` is not indented, so it comes after the loop.

## debrief

Start at zero, loop, test, add one, report. You will write this pattern hundreds of times.

@@@ level wu-07
title: Counting from zero
lang: python
kind: predict
act: 1
concepts: lists, indexes
read: python-loops

## solution

```python solution
hosts = ["web01", "db02", "mail01"]
print(hosts[0])
print(hosts[2])
print(hosts[-1])
print(len(hosts))
```

## hints

- The first item is number 0.
- `-1` means the last item.

## debrief

There are three items, but the last index is 2. `hosts[3]` would stop the script with an `IndexError`.

@@@ level wu-08
title: The range of range
lang: python
kind: predict
act: 1
concepts: range(), loops
read: python-loops

## solution

```python solution
for n in range(3):
    print(n)
for n in range(2, 5):
    print("try", n)
```

## hints

- `range(3)` starts at 0 and stops **before** 3.
- `range(2, 5)` starts at 2 and stops before 5.

## debrief

`range()` never includes its last number. `range(3)` does give you three numbers, though, which is usually what you want.

@@@ level wu-09
title: In or out?
lang: python
kind: fill
act: 1
concepts: in, lists
read: python-if

## brief

Fill the gap so that the script prints a line for each **risky** port:

```text
23 is risky
3389 is risky
```

## starter

```python starter
risky = [21, 23, 3389]
for port in [22, 23, 443, 3389]:
    if port ____ risky:
        print(port, "is risky")
```

## solution

```python solution
risky = [21, 23, 3389]
for port in [22, 23, 443, 3389]:
    if port in risky:
        print(port, "is risky")
```

## hints

- You want to ask whether the list contains the port.
- It is a two-letter word that you have just used on the line above.

## debrief

`in` does two jobs. In a `for` line it means "take each one". In an `if` it asks "is it there?"

## check

- case main: Two risky ports

@@@ level wu-10
title: Slice of text
lang: python
kind: predict
act: 1
concepts: strings, slices
read: python-strings

## solution

```python solution
name = "invoice.pdf.exe"
print(name[:7])
print(name[-4:])
print(name.split(".")[1])
```

## hints

- `[:7]` is the first seven characters.
- `[-4:]` is the last four, and the dot counts.
- `split(".")` gives `invoice`, `pdf` and `exe`. Number 1 is the second.

## debrief

The real ending is `.exe`. A `.pdf` in the middle is there to fool people.

@@@ level wu-11
title: Look it up
lang: python
kind: order
act: 1
concepts: dictionaries, .get()
read: python-dictionaries

## brief

Put the lines in order. The script prints:

```text
22 SSH
99 unknown
```

## solution

```python solution
services = {22: "SSH", 80: "HTTP"}
for port in [22, 99]:
    name = services.get(port, "unknown")
    print(port, name)
```

## hints

- The dictionary has to exist before anything looks inside it.
- Inside the loop, `name` is made on one line and printed on the next.

## debrief

`.get()` gives back your second value when the key is missing, so one odd port does not stop the script.

@@@ level wu-12
title: Return is not print
lang: python
kind: predict
act: 1
concepts: functions, return
read: python-functions

## solution

```python solution
def double(n):
    print("working")
    return n * 2

answer = double(4)
print("answer:", answer)
double(10)
```

## hints

- Making a function prints nothing. It runs when it is called.
- It is called twice, so `working` is printed twice.
- The last line gets 20 back, but does nothing with it.

## debrief

`return` hands a value back to your code. It never shows anything on the screen by itself.

@@@ level wu-13
title: Early exit
lang: python
kind: predict
act: 1
concepts: break, continue
read: python-loops

## solution

```python solution
for n in [1, 2, 3, 4, 5]:
    if n == 2:
        continue
    if n == 4:
        break
    print(n)
print("end")
```

## hints

- `continue` skips the rest of this turn, so 2 is never printed.
- `break` leaves the loop for good.
- 5 is never reached.

## debrief

`continue` is "next, please". `break` is "that is enough".

@@@ level wu-14
title: Two names, one list
lang: python
kind: predict
act: 1
concepts: lists, copies
read: python-loops

## solution

```python solution
morning = ["ana", "ben"]
evening = morning
evening.append("cat")
print(len(morning))
night = morning.copy()
night.append("dan")
print(len(morning))
```

## hints

- `evening = morning` does not copy the list. Both names point to the same one.
- `.copy()` makes a new list, so changing it leaves the old one alone.

## debrief

3 both times. Sharing a list by accident is one of the most common bugs in Python. When you want a second list, ask for one.

@@@ level wu-15
title: Unique visitors
lang: python
kind: order
act: 1
concepts: sets, loops
read: python-collections

## brief

Put the lines in order. The script prints each address **once**, the first time it appears:

```text
10.0.0.5
10.0.0.9
```

## solution

```python solution
seen = set()
for ip in ["10.0.0.5", "10.0.0.9", "10.0.0.5"]:
    if ip in seen:
        continue
    seen.add(ip)
    print(ip)
```

## hints

- Start with an empty set.
- Check whether you have seen the address before you add it.
- `continue` is the most indented line, so it belongs under the `if`.

## debrief

Add first and check second, and nothing would ever be printed. Order matters.

@@@ level wu-16
title: Quotes matter
lang: bash
kind: predict
act: 2
concepts: variables, quotes
read: bash-basics

## solution

```bash solution
#!/bin/bash
HOST=web01
echo HOST
echo "$HOST"
echo '$HOST'
```

## hints

- Without the `$`, it is only a word.
- Double quotes swap a variable for its value.
- Single quotes print exactly what is inside them.

## debrief

Double quotes for text with variables, single quotes for text that must stay exactly as it is.

@@@ level wu-17
title: Hello again
lang: bash
kind: order
act: 2
concepts: variables, command substitution
read: bash-basics

## brief

Put the lines in order. The script prints `3 lines in names.txt`.

## files

```file names.txt
ana
ben
cat
```

## solution

```bash solution
#!/bin/bash
FILE=names.txt
COUNT=$(grep -c "" "$FILE")
echo "$COUNT lines in $FILE"
```

## hints

- `#!/bin/bash` is always the first line.
- `COUNT` needs `FILE`, and the `echo` needs both.

## debrief

`grep -c ""` matches every line, so it counts them all.

@@@ level wu-18
title: Mind the gap
lang: bash
kind: fill
act: 2
concepts: if, comparing numbers
read: bash-if

## brief

Fill the gap so that the script prints `Low disk` when `FREE` is **less than** 10.

## starter

```bash starter
#!/bin/bash
FREE=$1
if [ "$FREE" ____ 10 ]; then
  echo "Low disk"
else
  echo "Fine"
fi
```

## solution

```bash solution
#!/bin/bash
FREE=$1
if [ "$FREE" -lt 10 ]; then
  echo "Low disk"
else
  echo "Fine"
fi
```

## files

```args case=main
4
```

```args case=lots
80
```

```args case=edge
10
```

## hints

- Bash compares numbers with short words that start with a dash.
- "Less than" is `-lt`.

## debrief

Do not reach for `<` here. Inside `[ ]` it means "read from a file", and your script would look for a file called `10`.

## check

- case main: 4 GB free
- case lots: 80 GB free
- case edge: Exactly 10

@@@ level wu-19
title: Sums in Bash
lang: bash
kind: predict
act: 2
concepts: arithmetic
read: bash-arithmetic

## solution

```bash solution
#!/bin/bash
A=7
B=2
echo "$A+$B"
echo "$((A + B))"
echo "$((A / B))"
```

## hints

- Without `$(( ))`, a sum is only text.
- Bash has whole numbers only. It throws the remainder away.

## debrief

7 divided by 2 is 3 in Bash. When you need decimals, hand the sum to `awk`.

@@@ level wu-20
title: Down the pipe
lang: bash
kind: predict
act: 2
concepts: pipes, sort, uniq
read: bash-pipes

## solution

```bash solution
#!/bin/bash
printf 'tea\ncoffee\ntea\n' | sort | uniq
echo "--"
printf 'tea\ncoffee\ntea\n' | uniq
```

## hints

- `sort` puts equal lines next to each other, and `uniq` then joins them.
- `uniq` alone only joins lines that are **already** next to each other.
- In the second one, the two `tea` lines are apart.

## debrief

`uniq` without `sort` is a classic mistake. It looks right on a small test and goes wrong on a real log.

@@@ level wu-21
title: Who was denied?
lang: bash
kind: order
act: 2
concepts: loops, grep, counting
read: bash-loops

## brief

Put the lines in order. For each name, the script prints how many times the door refused them:

```text
ana 0
ben 2
```

## files

```file door.log
08:01 ana allowed
08:02 ben denied
08:03 ben denied
```

## solution

```bash solution
#!/bin/bash
for NAME in ana ben; do
  COUNT=$(grep -c "$NAME denied" door.log)
  echo "$NAME $COUNT"
done
```

## hints

- `for ... do` opens the loop and `done` closes it.
- The count is worked out before it is printed.

## debrief

`grep -c` prints 0 when nothing matches, which is exactly what you want in a report.

@@@ level wu-22
title: Which column?
lang: bash
kind: predict
act: 2
concepts: awk, fields
read: bash-awk

## solution

```bash solution
#!/bin/bash
LINE="02:14 web01 login root"
echo "$LINE" | awk '{print $2}'
echo "$LINE" | awk '{print $NF}'
echo "$LINE" | awk '{print NF}'
```

## hints

- Fields are counted from 1.
- `NF` is the number of fields. `$NF` is the field with that number.

## debrief

`$NF` is always the last field, however long the line is. That makes it handy for messy logs.

@@@ level wu-23
title: The right tool
lang: bash
kind: fill
act: 2
concepts: grep options
read: bash-grep

## brief

Fill the gap so that the script prints the lines that do **not** contain `ok`:

```text
db02 down
```

## files

```file status.txt
web01 ok
db02 down
mail01 ok
```

## starter

```bash starter
#!/bin/bash
grep ____ "ok" status.txt
```

## solution

```bash solution
#!/bin/bash
grep -v "ok" status.txt
```

## hints

- It is an option: a dash and one letter.
- Think of "invert".

## debrief

`-v` turns a search inside out. `-i` ignores capitals, `-c` counts and `-n` adds line numbers.

## check

- case main: One server is down

@@@ level wu-24
title: Trim the path
lang: bash
kind: predict
act: 2
concepts: parameter expansion
read: bash-strings

## solution

```bash solution
#!/bin/bash
FILE=/var/log/auth.log.gz
echo "${FILE##*/}"
echo "${FILE%/*}"
echo "${FILE%.gz}"
echo "${#FILE}"
```

## hints

- `##*/` cuts everything up to the last slash.
- `%/*` cuts from the last slash to the end.
- `${#FILE}` is the length. Count every character, slashes and dots included.

## debrief

`#` cuts from the front and `%` cuts from the back. Double either one, as in `##`, to cut as much as possible.

@@@ level wu-25
title: And then, or else
lang: bash
kind: predict
act: 2
concepts: exit status, &&, ||
read: bash-errors

## solution

```bash solution
#!/bin/bash
true && echo "one"
false && echo "two"
false || echo "three"
true || echo "four"
echo "five"
```

## hints

- `true` always works and `false` always fails.
- `&&` runs the next command only if the first one worked.
- `||` runs it only if the first one failed.

## debrief

You will see `|| exit 1` at the end of many lines. It means "if this fails, stop here".

@@@ level wu-26
title: Sort it out
lang: bash
kind: order
act: 2
concepts: case, patterns
read: bash-case

## brief

Put the lines in order. The script prints `photo.png: image`.

## solution

```bash solution
#!/bin/bash
FILE=photo.png
case "$FILE" in
  *.png) KIND=image ;;
  *) KIND=other ;;
esac
echo "$FILE: $KIND"
```

## hints

- `case` opens the block and `esac` closes it.
- `*)` matches everything, so it has to come last.

## debrief

Put `*)` first and every file would be `other`. Bash uses the first pattern that fits.

@@@ level wu-27
title: Lost in the subshell
lang: bash
kind: predict
act: 2
concepts: subshells, variables
read: bash-loops

## solution

```bash solution
#!/bin/bash
COUNT=1
(COUNT=5; echo "inside $COUNT")
echo "outside $COUNT"
{ COUNT=9; }
echo "after $COUNT"
```

## hints

- Round brackets run their commands in a copy of the shell.
- When the copy ends, its variables go with it.
- Curly brackets do not make a copy.

## debrief

A loop at the end of a pipe also runs in a copy. That is why a counter inside one so often comes out as 0.

@@@ level wu-28
title: A quoted list
lang: bash
kind: predict
act: 2
concepts: arrays, quotes
read: bash-arrays, bash-quoting

## solution

```bash solution
#!/bin/bash
FILES=("may report.txt" "june.txt")
echo "${#FILES[@]}"
for F in "${FILES[@]}"; do echo "[$F]"; done
for F in ${FILES[@]}; do echo "($F)"; done
```

## hints

- The array has two items. One of them has a space in it.
- In quotes, `"${FILES[@]}"` keeps each item whole.
- Without quotes, Bash splits at every space.

## debrief

Two files became three. If that loop had said `rm`, it would have gone looking for the wrong things.

@@@ level wu-29
title: Read the settings
lang: bash
kind: order
act: 2
concepts: while read, IFS
read: bash-loops

## brief

Put the lines in order. The script prints each setting from `app.conf`:

```text
port is 8080
mode is safe
```

## files

```file app.conf
port=8080
mode=safe
```

## solution

```bash solution
#!/bin/bash
while IFS== read -r KEY VALUE; do
  echo "$KEY is $VALUE"
done < app.conf
```

## hints

- The loop opens with `while` and closes with `done`.
- `< app.conf` goes on the closing line. It feeds the file to the loop.

## debrief

`IFS==` looks like a typing mistake. It sets `IFS`, the character to split at, to `=`.

@@@ level wu-30
title: Function or file?
lang: bash
kind: fill
act: 2
concepts: functions, arguments
read: bash-functions

## brief

Fill the gap so that the function greets whoever it is given:

```text
Hello ana
Hello ben
```

## starter

```bash starter
#!/bin/bash
greet() {
  echo "Hello ____"
}
greet ana
greet ben
```

## solution

```bash solution
#!/bin/bash
greet() {
  echo "Hello $1"
}
greet ana
greet ben
```

## hints

- A function reads its arguments the same way a script does.
- The first argument is `$1`.

## debrief

Inside a function, `$1` is the function's first argument, not the script's.

## check

- case main: Two greetings
- forbid /Hello (ana|ben)/: Use the function's argument, so it works for any name.

@@@ level wu-31
title: Single or double?
lang: powershell
kind: predict
act: 3
concepts: variables, quotes
read: ps-basics

## solution

```powershell solution
$name = "WS-042"
"Host: $name"
'Host: $name'
"Host: $($name.Length)"
```

## hints

- Double quotes swap a variable for its value. Single quotes do not.
- `$( )` works something out and puts the answer in the text.
- Count every character in the name, and the dash.

## debrief

Text on a line of its own is printed, so `Write-Output` is optional.

@@@ level wu-32
title: Make it, then use it
lang: powershell
kind: order
act: 3
concepts: variables, arithmetic
read: ps-basics

## brief

Put the lines in order. The script prints `25% used`.

## solution

```powershell solution
$size = 200
$used = 50
$percent = $used / $size * 100
"$percent% used"
```

## hints

- The sum needs both numbers, so it comes after them.
- Print the answer last.

## debrief

Two of these lines can go either way round. `$size` and `$used` do not depend on each other.

@@@ level wu-33
title: Not that arrow
lang: powershell
kind: fill
act: 3
concepts: if, comparing numbers
read: ps-if

## brief

Fill the gap so that the script prints `Too many` when `$failed` is **more than** 5.

## starter

```powershell starter
$failed = 8
if ($failed ____ 5) {
    "Too many"
} else {
    "Fine"
}
```

## solution

```powershell solution
$failed = 8
if ($failed -gt 5) {
    "Too many"
} else {
    "Fine"
}
```

## hints

- PowerShell compares with short words that start with a dash.
- "Greater than" is `-gt`.

## debrief

In PowerShell, `>` sends output to a file. `$failed > 5` would quietly make a file called `5`.

## check

- case main: 8 failures
- require /-gt\s*5/i: Compare with -gt.

@@@ level wu-34
title: The first one wins
lang: powershell
kind: predict
act: 3
concepts: types, joining
read: ps-basics

## solution

```powershell solution
"5" + 3
5 + "3"
"5" * 3
```

## hints

- PowerShell looks at the **left** side to decide what you mean.
- Text plus something joins them. A number plus something adds them.
- Text times 3 repeats it.

## debrief

`53`, then `8`, then `555`. Put `[int]` in front of a value that must be a number, and there is no guessing.

@@@ level wu-35
title: Capital offence
lang: powershell
kind: predict
act: 3
concepts: comparing text
read: ps-if

## solution

```powershell solution
"ADMIN" -eq "admin"
"ADMIN" -ceq "admin"
"admin01" -like "admin*"
"admin01" -like "admin"
```

## hints

- PowerShell prints `True` or `False`, with a capital letter.
- `-eq` ignores capitals. `-ceq` does not.
- `-like` has to match the whole text. `*` stands for anything.

## debrief

Most languages care about capitals unless you say otherwise. PowerShell is the other way round.

@@@ level wu-36
title: Keep the failures
lang: powershell
kind: order
act: 3
concepts: foreach, counters
read: ps-loops

## brief

Put the lines in order. The script prints `2 failures`.

## solution

```powershell solution
$count = 0
foreach ($result in @("ok", "fail", "fail")) {
    if ($result -eq "fail") {
        $count++
    }
}
"$count failures"
```

## hints

- The spaces show what is inside what.
- The counter starts before the loop and is printed after it.
- Each `{` needs its `}` at the same depth.

## debrief

`$count++` adds one. The same few lines count anything you like.

@@@ level wu-37
title: Down the line
lang: powershell
kind: predict
act: 3
concepts: pipeline, Where-Object, ForEach-Object
read: ps-pipeline

## solution

```powershell solution
1, 2, 3, 4 | Where-Object { $_ -gt 2 }
"--"
1, 2, 3 | ForEach-Object { $_ * 10 }
```

## hints

- `$_` is the item being looked at.
- `Where-Object` keeps some items and changes none of them.
- `ForEach-Object` does something with every item.

## debrief

One filters, the other transforms. Between them they do most of the work in PowerShell.

@@@ level wu-38
title: Object lesson
lang: powershell
kind: fill
act: 3
concepts: objects, properties
read: ps-pipeline

## brief

Fill the gap so that the script prints the **name** of each stopped service:

```text
Spooler
```

## starter

```powershell starter
$services = @(
    [pscustomobject]@{ Name = "Spooler"; Status = "Stopped" }
    [pscustomobject]@{ Name = "EventLog"; Status = "Running" }
)
$services | Where-Object { $_.Status -eq "Stopped" } | ForEach-Object { $_.____ }
```

## solution

```powershell solution
$services = @(
    [pscustomobject]@{ Name = "Spooler"; Status = "Stopped" }
    [pscustomobject]@{ Name = "EventLog"; Status = "Running" }
)
$services | Where-Object { $_.Status -eq "Stopped" } | ForEach-Object { $_.Name }
```

## hints

- After the dot goes the name of a property.
- Look at the first two lines: each object has a `Name` and a `Status`.

## debrief

You never had to cut up a line of text. That is what PowerShell gains from passing objects.

## check

- case main: One stopped service
- forbid /ForEach-Object \{ "Spooler"/i: Read the property, so it works for other services.

@@@ level wu-39
title: Top of the list
lang: powershell
kind: order
act: 3
concepts: pipeline, Sort-Object, Select-Object
read: ps-pipeline

## brief

Put the lines in order. The script prints the **two biggest** numbers, biggest first:

```text
90
70
```

## solution

```powershell solution
$sizes = 40, 90, 10, 70
$sizes |
    Sort-Object -Descending |
    Select-Object -First 2
```

## hints

- A line that ends with `|` carries on to the next one.
- Sort first, then take the top two.

## debrief

Swap the last two steps and you would get the first two numbers in the list, sorted. That is a different question.

@@@ level wu-40
title: Split and join
lang: powershell
kind: predict
act: 3
concepts: -split, -join
read: ps-strings

## solution

```powershell solution
$parts = "10.0.4.17" -split "\."
$parts.Count
$parts[-1]
$parts[0..2] -join "."
```

## hints

- The text is cut at each dot, which gives four pieces.
- `[-1]` is the last piece.
- `[0..2]` is pieces 0, 1 and 2.

## debrief

`-split` uses a pattern in which a dot means "any character". The backslash says "a real dot".

@@@ level wu-41
title: Missing keys
lang: powershell
kind: predict
act: 3
concepts: hashtables
read: ps-collections

## solution

```powershell solution
$ports = @{ ssh = 22; web = 443 }
$ports["ssh"]
"[$($ports["ftp"])]"
$ports.ContainsKey("web")
$ports.Count
```

## hints

- A key that is not there gives you nothing, and no error.
- Nothing, inside text, takes up no space at all.
- `ContainsKey` answers `True` or `False`.

## debrief

A missing key is silent in PowerShell. Python would have stopped with a `KeyError`.

@@@ level wu-42
title: One is not a list
lang: powershell
kind: predict
act: 3
concepts: arrays, @( )
read: ps-loops

## solution

```powershell solution
$found = @("ab", "cd", "ef" | Where-Object { $_ -like "c*" })
$found.Count
$found[0]
$one = "ab", "cd", "ef" | Where-Object { $_ -like "c*" }
$one[0]
```

## hints

- `@( )` makes sure the result is an array, even with one item in it.
- Without it, a single result is just that one piece of text.
- The first item of a piece of text is its first letter.

## debrief

This bug hides until the day a search finds exactly one thing. Wrap it in `@( )` whenever you mean to count or index the result.

@@@ level wu-43
title: What comes back
lang: powershell
kind: predict
act: 3
concepts: functions, return values
read: ps-functions

## solution

```powershell solution
function Get-Answer {
    "working"
    return 42
}
$result = @(Get-Answer)
$result.Count
$result[1]
```

## hints

- Everything a function prints is part of what it gives back.
- So `$result` holds two things: some text and a number.
- Nothing is shown until the last two lines.

## debrief

This surprises everybody once. To print a note that is not part of the answer, use `Write-Host` or `Write-Verbose`.

@@@ level wu-44
title: Safe landing
lang: powershell
kind: order
act: 3
concepts: try, catch
read: ps-errors

## brief

Put the lines in order. The text is not a number, so the script prints `not a number`.

## solution

```powershell solution
$text = "abc"
try {
    $number = [int]$text
    "got $number"
} catch {
    "not a number"
}
```

## hints

- `try` comes first, and `catch` holds what to do when it fails.
- `got $number` should only be printed if the line before it worked.

## debrief

When `[int]$text` fails, PowerShell jumps straight to `catch`. The line in between never runs.

@@@ level wu-45
title: Count them up
lang: powershell
kind: fill
act: 3
concepts: hashtables, counting
read: ps-collections

## brief

Fill the gap so that the script counts each event:

```text
2
1
```

## starter

```powershell starter
$counts = @{}
foreach ($id in 4625, 4624, 4625) {
    $counts[____]++
}
$counts[4625]
$counts[4624]
```

## solution

```powershell solution
$counts = @{}
foreach ($id in 4625, 4624, 4625) {
    $counts[$id]++
}
$counts[4625]
$counts[4624]
```

## hints

- The key is the thing you are counting.
- It is the variable from the `foreach` line.

## debrief

The first time a key is used it starts from nothing, and `++` turns nothing into 1.

## check

- case main: Three events
