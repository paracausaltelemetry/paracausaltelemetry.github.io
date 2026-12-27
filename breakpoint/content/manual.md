# Breakpoint field manual

The reference for Breakpoint, the coding game on this site. Levels link here from their "Read" list; the README tab in the game opens the same pages.

Sections open with "## Title {#anchor}" and belong to the part ("# Part") above them.
Inside a section use "###" for sub-headings. scripts/build-breakpoint.mjs builds the page.
An example opened with "```python run" is run by the builder, which adds what it prints (see scripts/lib/breakpoint-examples.mjs).

# Using Breakpoint

## Start here {#start-here}

New to coding? You do not need to know anything before you begin. Start with **Python** if you have no preference: it reads the most like English. Pick **Bash** if you use Linux or a Mac, or **PowerShell** if you use Windows.

Work through a level like this:

1. **Read "Learn it first".** It explains one idea with a small example.
2. **Read "Your task".** The grey box shows exactly what your script should print.
3. **Press Run before you change anything.** See what the starter code does.
4. **Change one thing, then press Run again.** Small steps make mistakes easy to find.
5. **Press Check** when the output looks right.

If you are stuck:

- Press **Step** to run the script one line at a time and watch the variables change.
- Open a **Hint**. They start gently, and using them costs nothing.
- Read [When it goes wrong](#reading-errors) if you see an error.
- Look at the solution if you need to. Later, use **Practise again** to solve the level yourself.

Only have two minutes? Try a **warm-up**. They are short puzzles with little or no typing, and they are all open from the start.

Everyone looks things up, however long they have been coding. You are not meant to remember it all.

## Words you will meet {#words}

| Word | Means |
| --- | --- |
| Script | a list of instructions, run from top to bottom |
| Run | make the computer follow the instructions |
| Output | what the script prints |
| Input | what the script is given to work on |
| Variable | a name for a value |
| String | a piece of text |
| Integer | a whole number |
| List or array | several values, in order |
| Dictionary or hashtable | pairs of keys and values, for looking things up |
| Condition | a test that is either true or false |
| Loop | lines that run again and again |
| Function | lines with a name, so you can use them again |
| Argument or parameter | a value you hand to a function or a script |
| Return | hand a value back from a function |
| Comment | a note for people, starting with `#`, which the computer skips |
| Error | what you see when the computer cannot do what you asked |

## When it goes wrong {#reading-errors}

Errors are normal. Read the message slowly: it nearly always tells you **which line** and **what kind of problem**. The mistake is on that line, or just above it.

Here is a Python error:

```python run fails
name = "web01"
print(nmae)
```

It says line 2 uses a name that does not exist. `nmae` should be `name`.

### Python

| Message | Usual cause |
| --- | --- |
| `NameError` | a spelling mistake, or text with no quotes round it |
| `SyntaxError` | a missing `:`, bracket or quote, often on the line above |
| `IndentationError` | the spaces at the start of the line are wrong |
| `ValueError: invalid literal for int()` | the text is not a number |
| `TypeError` | mixing types, such as adding text to a number |
| `KeyError` | the key is not in the dictionary |
| `IndexError` | the list is shorter than you thought |

### Bash

| Message | Usual cause |
| --- | --- |
| `command not found` | a spelling mistake, or spaces around `=` in `NAME=value` |
| `No such file or directory` | the wrong file name or folder |
| `unexpected end of file` | a missing `fi`, `done`, `esac` or `}` |
| `looking for matching` | a quote, `(` or `${` that is never closed |
| `bad substitution` | something wrong between `${` and `}`: a space, a stray symbol or a missing bracket |
| `integer expression expected` | a number test, such as `-eq`, was given text or nothing |

Bash carries on after most errors, so look at the **first** message, not the last.

### PowerShell

| Message | Usual cause |
| --- | --- |
| `is not recognized` | a spelling mistake in a command's name |
| `Missing closing '}'` | a missing `}`, `)` or quote |
| `null-valued expression` | the variable is empty: check its spelling |
| `Cannot convert value` | the text is not a number |
| `Cannot find path` | the wrong file name or folder |

### No error, but the wrong answer

- Compare your output with the task one character at a time. Look for capitals, spaces and full stops.
- Print a variable just before the line you do not trust.
- Press **Step** and check each value against what you expected.

## How the game works {#how-it-works}

### The buttons

- **Run** (Ctrl+Enter) tries your script on the example. While a script is stuck, the button says **Stop**.
- **Check** (Ctrl+Shift+Enter) also tries it on hidden cases, to make sure it works with other input. Some levels also check how you solved them.
- **Step** runs the example one line at a time. The marked line is the one about to run. Move back and forth to see each variable change. What a line changed is shown at the end of it.
- **Reading errors:** when a script fails, the line is marked in red and a note under the message says what it means. **Compare every line** shows your output beside the expected output.
- **Hint** opens one hint at a time, then the solution. Using the solution marks the level as solved with help. So does opening a hidden case that failed.
- **Reset** puts the starter code back.

### The editor

- **Suggestions** appear as you type. Tab takes the first one. To pick another, use the arrow keys, then Enter. Ctrl+Space shows them at any time.
- **Marked mistakes:** a line that cannot be read gets a wavy line once you move on from it. A note under the editor says what is wrong, and its line number takes you there.
- **Breakpoints:** click a line number, or press F9, to put a dot beside it. Step then goes straight to that line, and **Next breakpoint** carries on to the next one.
- **Options**, under the editor, changes the text size, turns these helpers off and lists the keys.

### The tabs

- **Test input** lets you change the files, arguments or test code. Your script and the reference solution both run on it, and you see where they differ. You can step through your own input too.
- **Solution** appears once a level is solved, so you can compare your answer with ours.
- **Notes** are yours to write. An investigation shares one set across its steps, and can be downloaded as a case report.
- **README.md** is this manual, open at the part the level needs.

### The tracks

- **Warm-ups** are short puzzles in all three languages. In **Predict**, you read a script and type what it prints. In **Order**, you put its lines in the right order, by dragging them or with the arrow buttons. In **Fill in**, you replace each `____`. After you solve a Predict level, Step shows you how it runs.
- **Python**, **Bash** and **PowerShell** start from nothing. Solving a level unlocks the next.
- **Bug hunts** are all open from the start. The script looks right on the example, so press Check to see which hidden case fails, or use Test input to find an input that breaks it. The Changes tab compares your fix with the original.
- **Investigations** follow one incident over several steps. Use any of the three languages, and switch whenever you like. What you find in one step becomes a file under `evidence/` in the next.

### The playground

The **Playground** runs any script you like, with no task and no marks. Each language keeps its own script. Under **Files and input** you can give it files to read, arguments and typed input. Step works there too.

### Keeping going

- **Today's level** picks one unsolved level for you each day, from those you can open.
- **Surprise me** opens a random one.
- **Review** appears when there are levels to go back to: ones you solved with help, or a while ago. It opens up to five, one after another, from their original code. Each time you pass one without help, it waits twice as long before it comes back.
- **Your progress** shows how far you are in each track, the days you solved something, levels worth another go and your milestones.

### Good to know

- The box above the level list finds levels by name or concept, in every track.
- **Practise again** restarts a solved level from its original code. Pass without the solution to clear "with help". The level list can show the ones worth another go.
- Progress is saved in this browser only. Save it to a file from **Your progress** to move it to another one.
- Trailing spaces and blank lines at the start or end are ignored. Everything else must match.
- In Bash, a whole pipeline is one step. Steps marked "in a subshell" change copies of your variables, and the copies are lost when it ends.
- In PowerShell, each command in a pipeline finishes here before the next one starts. Real PowerShell passes items along one at a time.

## What runs here {#what-runs-here}

Your code stays in your browser. The interpreters are written for the game and cover most of each language, not all of it.

### Python

Python 3 syntax, including f-strings, comprehensions, generators, classes, exceptions, `with` and `match`. These modules are available: `re`, `json`, `csv`, `datetime`, `collections`, `ipaddress`, `hashlib`, `hmac`, `secrets`, `random`, `base64`, `binascii`, `sqlite3` (in memory), `os`, `os.path`, `posixpath`, `pathlib`, `bisect`, `sys`, `io`, `urllib.parse`, `html`, `math`, `string`, `itertools`, `functools`, `operator`, `dataclasses`, `typing`, `enum`, `shlex`, `ast`, `fnmatch`, `textwrap`, `abc`, `contextlib`, `struct`, `zlib` (decompress only) and `time`. There is no network and no `subprocess`.

### Bash

Bash syntax, including functions, arrays, `getopts`, `[[ ]]`, arithmetic, here-documents, process substitution and `trap`. The usual text tools work: `grep`, `sed`, `awk`, `sort`, `uniq`, `cut`, `tr`, `wc`, `head`, `tail`, `find`, `xargs`, `comm`, `diff`, `sha256sum`, `md5sum`, `base64`, `printf`, `date`, `mktemp` and more. Commands that would touch a real system (`ss`, `systemctl`, `crontab`) are replaced by canned output where a level needs them.

### PowerShell

PowerShell syntax as in Windows PowerShell 5.1 and PowerShell 7: the pipeline, script blocks, hashtables, `[pscustomobject]`, `switch`, `try`/`catch`, `class` and `enum`, and .NET types such as `[regex]`, `[datetime]`, `[convert]` and `[Text.Encoding]`. The file cmdlets work on the level's files. Cmdlets that read a Windows machine (`Get-Service`, `Get-Process`, `Get-WinEvent`, `Get-LocalUser`, `Get-ScheduledTask`, `Get-ItemProperty` on the registry and others) return the level's simulated machine, and the remediation cmdlets (`Stop-Service`, `Disable-LocalUser`, `Remove-ItemProperty`...) change it, so the checker can see what you did.

In PowerShell the clock is fixed at **14 March 2025, 09:30 UTC**, so a script that works out an age gives the same answer every time. Python and Bash use the real time.

# Python

## Basics {#python-basics}

`print()` shows something on the screen. Text goes in quotes. A **variable** is a name for a value, made with `=`.

```python run
name = "web01"      # text, called a string
alerts = 3          # a whole number, called an int
rate = 37.5         # a number with a decimal point, called a float

print("Host:", name)
print(f"{name} has {alerts} alerts")
```

- Several things in one `print()`, with commas between them, are printed with a space between each.
- An **f-string** has an `f` before the quote. Anything in curly brackets is swapped for its value.
- Python skips everything after a `#`. That is a comment.

You can change a variable at any time. The new value replaces the old one:

```python run
count = 1
count = count + 1
count += 1          # a shorter way to write the same thing
print(count)
```

## Reading input {#python-input}

`input()` reads one line and gives it to you as **text**. Turn it into a number with `int()` before you do sums with it.

```python run stdin="27,72"
failed = int(input())
total = int(input())
print(total - failed)
```

Each `input()` reads the next line. For a number with a decimal point, use `float()`.

To read every line, however many there are, loop over `sys.stdin`:

```python run stdin="alice,bob"
import sys

for line in sys.stdin:
    print("Hello", line.strip())
```

`.strip()` removes the line ending that comes with each line.

## Choosing with if {#python-if}

`if` runs some lines only when a test is true. Use `elif` ("else if") to try another test, and `else` for everything that is left.

```python run
failed = 7

if failed == 0:
    print("quiet")
elif failed < 5:
    print("a few")
else:
    print("a lot")
```

Python tries the tests from top to bottom, and stops at the first one that is true. Each test ends with a colon, and the lines that belong to it start with **four spaces**.

| Test | True when |
| --- | --- |
| `a == b`, `a != b` | they are equal, they are not |
| `a < b`, `a <= b` | a is less than b, a is at most b |
| `0 <= a <= 10` | a is between 0 and 10 |
| `a in items` | the list, dictionary or text contains a |
| `test1 and test2` | both are true |
| `test1 or test2` | at least one is true |
| `not test` | the test is false |

Empty text, `0`, an empty list and `None` all count as false, so `if not line:` means "if the line is empty".

## Lists and loops {#python-loops}

A **list** holds values in order. A **for loop** runs the same lines once for each value.

```python run
ports = [22, 80, 443]

for port in ports:
    print("open:", port)

print(len(ports), "ports")
```

The lines with four spaces are inside the loop. The first line without them runs once, after the loop has finished.

A common pattern is to start a counter before the loop and add to it inside:

```python run
ports = [22, 80, 443]
low = 0

for port in ports:
    if port < 100:
        low += 1

print(low, "low ports")
```

| Code | Does |
| --- | --- |
| `ports[0]`, `ports[-1]` | the first item, the last item |
| `ports.append(8080)` | add to the end |
| `for n in range(3):` | loop with 0, 1, 2 |
| `for i, port in enumerate(ports, 1):` | loop with a number for each item, from 1 |
| `while count > 0:` | loop for as long as the test is true |
| `continue` | skip to the next time round |
| `break` | leave the loop |

## Dictionaries {#python-dictionaries}

A **dictionary** pairs keys with values, so you can look something up by its key.

```python run
services = {22: "SSH", 80: "HTTP"}

print(services[22])
print(services.get(23, "unknown"))

services[443] = "HTTPS"
for port, name in services.items():
    print(port, name)
```

`services[23]` would stop with a `KeyError`, because 23 is not there. `.get()` gives you a fallback value instead. You can also check first, with `if 23 in services:`.

Dictionaries are good at counting. Start each new key at 0, then add one:

```python run
counts = {}
for word in ["ok", "fail", "ok"]:
    counts[word] = counts.get(word, 0) + 1
print(counts)
```

## Strings {#python-strings}

A **string** is a piece of text. These tools give you a new string or a list: the original does not change.

```python run
line = "Failed password for root from 203.0.113.9"

print("Failed" in line)
print(line.split()[3])
print(line.split(" from ")[1])
```

`split()` cuts text into a list. With nothing in the brackets it cuts at spaces. Otherwise it cuts at the text you give it. Counting starts at 0, so `[3]` is the fourth piece.

| Task | Code |
| --- | --- |
| Contains | `"Failed" in line` |
| Starts or ends with | `line.startswith("Mar")`, `name.endswith(".php")` |
| Split at spaces | `line.split()` |
| Split once, at a marker | `line.split(" from ", 1)` |
| Remove spaces from the ends | `text.strip()`, `.lstrip()`, `.rstrip()` |
| Change case | `.lower()`, `.upper()` |
| Replace | `text.replace("http", "hxxp")` |
| Join a list into text | `", ".join(items)` |
| Length | `len(text)` |
| Take a part (a slice) | `text[:5]` first five, `text[-3:]` last three |

To control how a value looks in an f-string, put a colon after it:

```python run
rate = 37.456
print(f"{rate:.1f}")        # one decimal place
print(f"[{42:5d}]")         # padded to 5 characters
print(f"[{'web01':<8}]")    # padded on the right to 8
print(f"{255:02x}")         # hexadecimal
print(f"{'web01'!r}")       # with its quotes
```

## Sets, sorting and counting {#python-collections}

A **set** holds each value once. It is the quickest way to remove repeats, or to ask "have I seen this before?"

```python run
seen = set()
for ip in ["10.0.0.1", "10.0.0.2", "10.0.0.1"]:
    seen.add(ip)
print(len(seen))
```

`sorted()` gives you a new list in order. Tell it **what to sort by** with `key`:

```python run
counts = {"sudo": 1, "login": 4, "logout": 1}

print(sorted(counts))
print(sorted(counts.items(), key=lambda item: item[1]))
print(sorted(counts.items(), key=lambda item: (-item[1], item[0])))
```

`lambda item: item[1]` is a tiny function with no name. Given a pair such as `("login", 4)`, it returns the count. In the last line it returns two things: the count with a minus sign, which puts the biggest first, then the name, which decides when the counts are equal.

`Counter` does the counting for you, and `defaultdict` starts every missing key off:

```python run
from collections import Counter, defaultdict

hits = Counter(["a", "b", "a"])
print(hits.most_common(1))      # the highest count first

by_ip = defaultdict(list)       # a missing key starts as an empty list
by_ip["10.0.0.1"].append("02:13")
print(by_ip["10.0.0.1"])
```

## Functions {#python-functions}

A **function** is a set of lines with a name. You hand it values, and it hands one back with `return`.

```python run
def port_range(port):
    if 0 <= port <= 1023:
        return "well-known"
    return "other"

print(port_range(22))
print(port_range(8080))
```

- `def` makes the function. The lines inside do not run until you **call** it, as in `port_range(22)`.
- `return` ends the function straight away.
- `return` and `print()` are different. `print()` shows a value to a person. `return` gives it back to your code, so you can use it.
- A function that ends without a `return` gives back `None`, which means "nothing".

To hand back two values, separate them with a comma, and unpack them the same way:

```python run
def split_address(text):
    host, port = text.split(":")
    return host, int(port)

host, port = split_address("web01:443")
print(host)
print(port)
```

To refuse bad input, raise an error: `raise ValueError("not a port")`. See [Errors](#python-errors).

## Files {#python-files}

```python
with open("auth.log") as log:       # closed automatically
    for line in log:                # one line at a time, "\n" included
        line = line.rstrip("\n")

with open("sample.bin", "rb") as f: # binary: bytes, not text
    data = f.read()

import os
for name in sorted(os.listdir("samples")):
    path = os.path.join("samples", name)
for folder, subfolders, files in os.walk("repo"):
    ...
```

`sys.stdin` is a file too: `for line in sys.stdin:` reads piped input line by line.

## Regular expressions {#python-regex}

```python
import re
PATTERN = re.compile(r"Failed password for (?:invalid user )?(\S+) from (\S+) port")
m = PATTERN.search(line)
if m:
    user, ip = m.group(1), m.group(2)
re.findall(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", text)   # every IPv4-looking token
re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "[email]", text)
```

Always write patterns as raw strings (`r"..."`) so backslashes reach the regex engine. `search` finds a match anywhere; `match` only at the start; `fullmatch` only if the whole string matches, which is what validation needs.

| Token | Means |
| --- | --- |
| `\d` `\w` `\s` | digit, word character, whitespace (`\D` `\W` `\S` are the opposites) |
| `.` | any character except newline (escape it as `\.` for a literal dot) |
| `*` `+` `?` `{2,5}` | repeats |
| `( )` `(?: )` `(?P<name> )` | capture, group without capturing, named capture |
| `^` `$` `\b` | start, end, word boundary |
| `(?i)` | ignore case |

## IP addresses {#python-ipaddress}

```python
import ipaddress
ip = ipaddress.ip_address("203.0.113.9")
ip.is_private, ip.is_loopback, ip.is_global
ip in ipaddress.ip_network("203.0.113.0/24")
sorted(ips, key=ipaddress.ip_address)       # numeric order, not text order
```

`ip_address()` raises `ValueError` for anything that is not an address, which makes it a strict validator.

`is_private` covers more than home and office addresses. It is also true for loopback, link-local and the ranges kept for examples, so it is true for `203.0.113.9`.

## CSV {#python-csv}

```python
import csv
with open("users.csv", newline="") as f:
    for row in csv.DictReader(f):     # each row is a dict keyed by the header
        print(row["username"], row["role"])
```

Every value is a string: `"no"`, `"False"` and `"0"` are all truthy. Compare them explicitly.

## Dates and times {#python-datetime}

```python
from datetime import date, datetime, timedelta, timezone
date.fromisoformat("2024-09-21")
datetime.strptime("Mar 14 02:13:05", "%b %d %H:%M:%S")   # parse with a format
when.strftime("%H:%M:%S")                                # format
(date(2025, 3, 14) - last).days                         # a timedelta's whole days
window = timedelta(seconds=60)
datetime.fromtimestamp(1741944600, tz=timezone.utc)
```

Syslog timestamps have no year, so `strptime` gives 1900. That is fine for comparing times within one log, but 1900 had no 29 February, so that date stops with a `ValueError`. Adding the year first avoids it: `datetime.strptime(f"2024 {text}", "%Y %b %d %H:%M:%S")`.

## JSON {#python-json}

```python
import json
with open("events.json") as f:
    events = json.load(f)              # lists and dicts
json.loads(text)                       # from a string
json.dumps(obj, indent=2, sort_keys=True)
event.get("additionalEventData", {}).get("MFAUsed")   # missing keys without KeyError
```

## Bytes and encodings {#python-encoding}

Text (`str`) and bytes (`bytes`) are different types. Convert with `.encode()` and `.decode()`, naming the encoding.

```python
import base64
base64.b64decode("aGVsbG8=")                       # b'hello'
base64.b64decode(blob).decode("utf-16-le")         # PowerShell -EncodedCommand
base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))   # base64url without padding (JWTs)
bytes.fromhex("3c363b")                             # hex to bytes
data.hex()                                          # bytes to hex
bytes(b ^ 0x5A for b in data)                       # XOR every byte
```

## Hashing and HMAC {#python-hashing}

```python
import hashlib, hmac, secrets
hashlib.sha256(data).hexdigest()                    # file fingerprints, IOCs
hmac.new(key, message, hashlib.sha256).hexdigest()  # a keyed signature
hmac.compare_digest(a, b)                           # constant-time comparison
secrets.token_urlsafe(32)                           # an unguessable token
```

A plain hash is not a password store: use a slow, salted function (`hashlib.scrypt`, or the `argon2-cffi` or `bcrypt` packages). MD5 and SHA-1 are fine for matching known files but broken for anything where an attacker chooses the input.

## sqlite3 {#python-sqlite}

```python
import sqlite3
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (name TEXT, role TEXT)")
conn.execute("SELECT role FROM users WHERE name = ?", (name,)).fetchall()
conn.executemany("INSERT INTO users VALUES (?, ?)", rows)
```

Values always go in as parameters (`?` here; other drivers use `%s` or `:name`). Never build SQL text from input. See [SQL injection](#vuln-sql-injection).

## Paths {#python-paths}

```python
import posixpath
full = posixpath.normpath(posixpath.join(BASE, requested))   # resolves "..", "." and "//"
full == BASE or full.startswith(BASE + "/")                  # still inside BASE?
```

On a real server also resolve symlinks (`os.path.realpath`) before the check, and prefer `pathlib.Path.is_relative_to()` on Python 3.9+. See [path traversal](#vuln-path-traversal).

## Running programs {#python-subprocess}

Not available inside the game, but the levels prepare its arguments, so here is the safe shape:

```python
import subprocess
subprocess.run(["ping", "-c", "1", host], check=True, capture_output=True, text=True, timeout=5)
```

A **list** of arguments goes straight to the program with no shell in between, so `;`, `|` and `$( )` in `host` are just characters. `shell=True`, `os.system()` and `os.popen()` hand a string to `/bin/sh`, which runs anything in it. If a value could start with `-`, validate it or put `--` before it. See [command injection](#vuln-command-injection).

## Parsing structured text {#python-parsing}

Real input is messy. A pattern that works:

1. Skip what you do not care about first (`if not line or line.startswith("#"): continue`).
2. Split on the strongest separator you can (`"=="`, `","`, a fixed marker).
3. Convert types at the edge: numbers with `int()`, versions with `tuple(int(p) for p in v.split("."))`, dates with `fromisoformat`.
4. Compare things as their real type: version `2.4.0` is older than `2.31.0`, though as text it sorts after it.

For real dependency work, use the `packaging` library (`packaging.version.Version`), which also understands pre-releases such as `2.0.0rc1`.

## Errors {#python-errors}

```python
try:
    port = int(text)
except ValueError as error:      # name the error you expect
    print("not a number:", error)
else:                            # only when nothing went wrong
    print("port", port)
finally:                         # always
    print("done")

class CaseError(Exception):      # your own type
    pass

raise CaseError("case 9 not found")
```

A traceback reads from the bottom up: the last line is the error, and the line above shows where it happened. Shrink the input until it still fails, then print the values just before that line.

## Classes {#python-classes}

```python
class Host:
    def __init__(self, name):    # runs on Host("web01")
        self.name = name
        self.ports = []          # each object gets its own list

    @property
    def risky(self):             # read as host.risky, no brackets
        return 23 in self.ports

class Server(Host):              # a child of Host
    def __init__(self, name, role):
        super().__init__(name)
        self.role = role
```

| Method | Runs on |
| --- | --- |
| `__repr__` | `print([x])`, the debugger |
| `__eq__`, `__lt__` | `a == b`, `a < b` and sorting |
| `__len__`, `__contains__`, `__iter__` | `len(x)`, `item in x`, `for item in x` |
| `__add__` | `a + b` |
| `__enter__`, `__exit__` | `with x:` |

For classes that mostly hold data:

```python
from dataclasses import dataclass, field
from enum import Enum

class Status(Enum):
    NEW = 1
    CLOSED = 2

@dataclass
class Case:                      # __init__, __repr__ and __eq__ are written for you
    number: int
    status: Status = Status.NEW
    notes: list = field(default_factory=list)
```

## Stacks, queues and searching {#python-structures}

```python
from collections import OrderedDict, deque
from bisect import bisect_left   # binary search in a sorted list

stack = []
stack.append(x)                  # push
stack.pop()                      # newest first

queue = deque()
queue.append(x)
queue.popleft()                  # oldest first; list.pop(0) is slow
```

| Need | Use |
| --- | --- |
| Matching pairs, undo | a stack |
| Fewest steps between two points | a queue (breadth-first search) |
| Fast "have I seen this?" | a set or dict |
| Look up in sorted data | binary search |
| Forget the oldest entry | `OrderedDict`, or `functools.lru_cache` for a function |

## Recursion {#python-recursion}

```python
def count_files(tree):
    total = 0
    for item in tree.values():
        if isinstance(item, dict):
            total += count_files(item)   # the same job on something smaller
        else:
            total += 1                   # the base case
    return total
```

Python stops at about 1000 calls deep. For deeper data, use a loop with your own stack.

## Generators {#python-generators}

```python
def failures(lines):
    for line in lines:
        if "Failed" in line:
            yield line           # hand over one item, then pause

with open("auth.log") as log:
    for line in failures(log):   # one line in memory at a time
        ...
```

`next(gen)` takes a single item. `(x * 2 for x in items)` is a generator in one line. A generator can only be read once.

## Decorators {#python-decorators}

```python
from functools import wraps

def logged(function):
    @wraps(function)                     # keeps the name and docstring
    def wrapper(*args, **kwargs):
        print("calling", function.__name__)
        return function(*args, **kwargs)
    return wrapper

@logged                                  # same as: scan = logged(scan)
def scan(host):
    ...
```

A decorator with settings, such as `@retry(3)`, needs one more layer: a function that takes the settings and returns the decorator.

## Testing {#python-testing}

```python
def test_defang():
    assert defang("http://a.example") == "hxxp://a[.]example"
    assert defang("") == ""
```

Save it as `test_defang.py` and run `pytest`. Aim at the edges: empty input, one item, the first and last allowed value, capitals, repeats.

## struct and zlib {#python-struct}

```python
import struct, zlib

magic, version, count = struct.unpack("<4sBH", data[:7])
name, offset = struct.unpack_from("<8sI", data, 16)   # start at byte 16
zlib.decompress(blob)                                 # raises zlib.error if damaged
```

| Code | Size | Meaning |
| --- | --- | --- |
| `<` / `>` | | little-endian / big-endian, with no padding |
| `B` / `H` / `I` / `Q` | 1 / 2 / 4 / 8 | unsigned whole numbers |
| `b` / `h` / `i` / `q` | 1 / 2 / 4 / 8 | signed |
| `8s` | 8 | bytes of fixed length |

# Bash

## Basics {#bash-basics}

`echo` prints text. A **variable** is a name for a value: make it with `=`, and read it with `$`.

```bash run
#!/bin/bash
HOST=web01
OWNER="night shift"

echo "Host: $HOST"
echo "Owner: $OWNER"
echo 'Not swapped: $HOST'
```

- There are **no spaces around `=`**. `HOST = web01` is an error.
- **Double quotes** swap `$HOST` for its value. **Single quotes** print it exactly as you typed it.
- Put double quotes round every variable, as in `"$HOST"`. It keeps values with spaces in one piece.
- Bash skips everything after a `#`. That is a comment.

To keep what a command prints, wrap the command in `$( )`:

```bash run
me=$(whoami)
echo "I am $me"
```

### Arguments

Values handed to a script are called **arguments**:

```bash run args="alice,30"
echo "First: $1"
echo "Second: $2"
echo "How many: $#"
```

### Did it work?

Every command ends with a number called its **exit status**. 0 means it worked, and anything else means it failed. `exit 1` ends your script and reports a failure.

`$?` holds the last command's status. `cmd1 && cmd2` runs the second command only if the first worked. `cmd1 || cmd2` runs it only if the first failed. See [Exit status](#bash-errors).

Many scripts start with `set -euo pipefail`. It stops the script at the first command that fails, or the first variable that was never set.

## Choosing with if {#bash-if}

`if` runs some lines only when a test is true. `fi` marks the end.

```bash run
FAILED=7

if [ "$FAILED" -eq 0 ]; then
  echo "quiet"
elif [ "$FAILED" -lt 5 ]; then
  echo "a few"
else
  echo "a lot"
fi
```

Bash tries the tests from top to bottom, and stops at the first one that is true. The spaces just inside `[ ` and ` ]` must be there, and so must the `then`.

| Numbers | True when |
| --- | --- |
| `[ "$a" -eq "$b" ]`, `-ne` | they are equal, they are not |
| `[ "$a" -gt "$b" ]`, `-ge` | a is more than b, a is at least b |
| `[ "$a" -lt "$b" ]`, `-le` | a is less than b, a is at most b |

`if` can also run a command, and ask whether it worked. Then there are no square brackets:

```bash
if grep -q "Failed" auth.log; then
  echo "found one"
fi
```

## More tests {#bash-tests}

Tests on text and files go in square brackets too.

| Test | True when |
| --- | --- |
| `[ "$a" = "$b" ]`, `!=` | the text is the same, it is different |
| `[ -z "$var" ]` | the variable is empty |
| `[ -n "$var" ]` | the variable is not empty |
| `[ -f "$path" ]` | it is a file |
| `[ -d "$path" ]` | it is a folder |

Double square brackets can do more, but only work in Bash:

```bash run
name="shell.php"
line="login from 203.0.113.9"

if [[ $name == *.php ]]; then
  echo "a PHP file"
fi

if [[ $line =~ from\ ([0-9.]+) ]]; then
  echo "address: ${BASH_REMATCH[1]}"
fi
```

`==` compares with a pattern, where `*` means "anything". `=~` uses a regular expression, and what the round brackets matched goes into `BASH_REMATCH`.

Always quote variables inside `[ ]`. An empty one with no quotes breaks the test.

## Patterns with case {#bash-case}

`case` compares one value with several patterns, and runs the lines for the first that fits.

```bash run
f="report.pdf"

case "$f" in
  *.php|*.phtml)
    echo "a script"
    ;;
  *.pdf)
    echo "a document"
    ;;
  *)
    echo "something else"
    ;;
esac
```

`*` means "anything", and `|` means "or". Each pattern ends with `)`, and its lines end with `;;`. Put `*)` last, because it fits everything.

## grep {#bash-grep}

`grep` prints the lines of a file that contain some text.

```file auth.log
02:13 Failed password for root
02:14 Accepted password for ana
02:15 Failed password for ben
```

```bash run
grep "Failed" auth.log
grep -c "Failed" auth.log
```

The text comes first, then the file. `-c` counts the lines instead of printing them. Letters like `-c` are called **options**, and they change what a command does:

| Option | Does |
| --- | --- |
| `-c` | count matching lines |
| `-i` | ignore case |
| `-v` | lines that do **not** match |
| `-o` | print only the matching part, one per line |
| `-E` | allow the full set of pattern signs (`+`, `?`, `{n}`, `|`, `( )`) |
| `-F` | treat the text as plain text, with no special signs |
| `-n` | show line numbers |
| `-r` | search folders and everything in them |
| `-q` | print nothing: just say whether it matched, for use with `if` |
| `-w` | match whole words only |

In a pattern, some signs are special: `.` means "any one character", and `[0-9]` means "any digit". To find a real dot, write `\.` or use `-F`.

## awk {#bash-awk}

`awk` reads one line at a time and cuts it into **fields** at the spaces. `$1` is the first field, `$2` the second, and `$0` is the whole line.

```file access.log
10.0.0.1 login 200
10.0.0.2 upload 950
10.0.0.1 upload 300
```

```bash run
awk '{print $2, $1}' access.log
```

Put the instruction in **single quotes**, so Bash does not swap `$1` for a script argument.

A test before the curly brackets chooses which lines to use:

```bash run
awk '$3 > 250 {print $1, $3}' access.log
```

`awk` can also add things up. `END` runs once, after the last line:

```bash run
awk '{total[$1] += $3} END {for (ip in total) print ip, total[ip]}' access.log | sort
```

`total[$1] += $3` keeps a separate total for each address. They come out in no fixed order, so send them through `sort`.

| Code | Means |
| --- | --- |
| `-F:` | cut at colons instead of spaces |
| `NF` | how many fields this line has, so `$NF` is the last one |
| `NR` | the line number, so `NR > 1` skips a header line |

## Pipelines {#bash-pipes}

A **pipe**, `|`, sends what one command prints into the next command. Each one does a single job.

```file auth.log
Failed password for root from 203.0.113.9
Failed password for ana from 198.51.100.7
Accepted password for ana from 10.0.0.5
Failed password for root from 203.0.113.9
```

```bash run
grep "Failed" auth.log | awk '{print $6}' | sort | uniq -c
```

Read it from left to right:

1. `grep` keeps the failed lines
2. `awk` prints the address from each
3. `sort` puts equal addresses next to each other
4. `uniq -c` joins equal lines and counts them

To build a pipeline, run the first command alone and look at the output. Then add the next one.

To rank the results, sort by the number and keep the top few: `| sort -k1,1nr -k2,2 | head -5`. That means "by field 1, as a number, biggest first, then by field 2".

| Tool | Does | Useful options |
| --- | --- | --- |
| `sort` | puts lines in order | `-n` as numbers, `-r` reversed, `-u` no repeats, `-k2,2` by field 2, `-t:` fields end at `:` |
| `uniq` | joins equal lines that are next to each other | `-c` count them |
| `cut` | keeps some fields | `-d: -f1,7` |
| `tr` | swaps or deletes characters | `tr 'a-z' 'A-Z'`, `tr -d '\r'` |
| `head`, `tail` | the first or last lines | `-n 5`, and `tail -n +2` starts from line 2 |
| `wc` | counts | `-l` lines |
| `comm` | compares two sorted files | `-13` only in the second, `-23` only in the first |
| `diff` | shows what changed between two files | `-u` with some lines around it |
| `xargs` | turns lines into arguments | `-0` with `find -print0` |

Some commands want a file, not a pipe. `<(command)` stands in for one: `comm -13 <(sort a) <(sort b)`.

## Loops {#bash-loops}

A **for loop** runs the same lines once for each thing in a list. `done` marks the end.

```bash run
count=0
for host in web01 db02 mail01; do
  echo "Checking $host"
  count=$((count + 1))
done
echo "$count hosts"
```

Sums go inside `$(( ))`. To loop over files, use `*`, which means "every name here":

```bash
for f in uploads/*; do
  [ -e "$f" ] || continue     # skip if the folder is empty
  echo "$f"
done
```

`continue` skips to the next time round, and `break` leaves the loop.

To go through a file **line by line**, use `while read`:

```file users.txt
ana admin
ben guest
```

```bash run
while read -r name role; do
  echo "$name is a $role"
done < users.txt
```

`read` puts the first word in `name` and the rest in `role`. `< users.txt` is where the lines come from.

- To keep each line exactly as it is, spaces and all: `while IFS= read -r line; do`.
- To cut at another character: `while IFS=: read -r name rest; do`.
- Do not loop over `$(cat file)` or `$(ls)`. They break names with spaces into pieces.

## sed {#bash-sed}

```bash
sed 's/old/new/' file          # first match on each line
sed 's/old/new/g' file         # every match
sed -E 's/([0-9]+)\.([0-9]+)/\2.\1/' file   # -E: modern regex; \1 reuses a capture
sed -n '5,10p' file            # print lines 5 to 10 only
sed '/^#/d' file               # delete comment lines
sed 's|/usr/bin|/opt/bin|g'    # any character can be the separator
```

## find {#bash-find}

```bash
find srv -type f -name '*.php'          # files by name (quote the pattern)
find / -type f -perm -4000 2>/dev/null  # setuid programs
find srv -type f -perm -0002            # world-writable files
find /tmp -mtime -1                     # changed in the last day
find . -type f -newer marker.txt        # changed after another file
find . -type f -print0 | xargs -0 sha256sum   # safe with any file name
```

`-perm -MODE` means "all these bits are set"; `-perm /MODE` means "any of these bits".

## Functions {#bash-functions}

```bash
is_private() {
  local a b c d                         # local keeps variables inside the function
  IFS=. read -r a b c d <<< "$1"        # split an address on dots
  [ "$a" -eq 10 ] && return 0
  return 1
}
if is_private "$ip"; then echo private; fi
```

Functions return an exit status (0 is true), not a value. To return data, `echo` it and capture it with `$( )`.

## Hashes {#bash-hashing}

```bash
sha256sum file                      # "hash  path"
sha256sum file | awk '{print $1}'   # just the hash
sha256sum site/* > manifest.sha256  # record a baseline
sha256sum -c manifest.sha256        # check it: OK / FAILED per file
```

## Encodings {#bash-encoding}

```bash
echo 'aGVsbG8K' | base64 -d      # decode
printf 'hello' | base64          # encode (printf adds no newline, echo does)
xxd -p file / od -An -tx1 file   # bytes as hex
```

Decode suspicious payloads to text and read them. Never pipe them into `sh` to see what they do.

## Quoting {#bash-quoting}

The shell splits unquoted expansions on spaces and expands `*`, `?` and `[` in them. Quote every expansion unless you want that:

| Write | Not |
| --- | --- |
| `"$f"` | `$f` |
| `"$@"` (all arguments, each kept whole) | `$*` or `$@` |
| `for f in dir/*` | `for f in $(ls dir)` |
| `cp -- "$f" "$dest"` | `cp $f $dest` (a file named `-rf` is an option) |
| `printf '%s\n' "$var"` | `echo $var` (`-n` or `-e` in the value changes echo) |

ShellCheck finds nearly every quoting bug; run it on anything you ship.

## Temporary files {#bash-tempfiles}

```bash
tmp=$(mktemp)                    # a new file with a random name, mode 600
dir=$(mktemp -d)                 # a private folder
trap 'rm -rf "$tmp" "$dir"' EXIT # cleaned up however the script ends
```

See [insecure temporary files](#vuln-tempfiles).

## Arithmetic {#bash-arithmetic}

```bash
total=$((a + b * 2))      # whole numbers only; no $ needed inside
((count++))               # as a command
if ((n % 5 == 0)); then echo "divides by 5"; fi
for ((i = 10; i > 0; i--)); do echo "$i"; done
echo $((16#ff))           # 255: read a hex number
```

`((x))` fails when the result is 0. Under `set -e`, write `count=$((count + 1))`.

## Arrays {#bash-arrays}

```bash
hosts=("web01" "db server")
hosts+=("cam07")
"${hosts[@]}"             # every item, each kept whole
${#hosts[@]}              # how many
${hosts[-1]}              # the last one
"${!hosts[@]}"            # the positions
unset 'hosts[-1]'         # remove one

declare -A owner          # keys are words
owner[web01]=platform
${owner[db01]:-unowned}   # a default
"${!owner[@]}"            # the keys, in no useful order
```

`local -n list=$1` lets a function work on the caller's array by name.

On a Mac, `/bin/bash` is version 3.2, from 2007. It has no `declare -A`, `local -n`, `${hosts[-1]}` or `${f^^}`. Run `bash --version` to check, and install a newer one with Homebrew if you need them.

## Cutting strings {#bash-strings}

| Write | Result for `f=/tmp/disk.image.gz` |
| --- | --- |
| `${f##*/}` | `disk.image.gz` |
| `${f%/*}` | `/tmp` |
| `${f%.*}` | `/tmp/disk.image` |
| `${f##*.}` | `gz` |
| `${f:0:4}` | `/tmp` |
| `${f/disk/tape}`, `${f//./-}` | first match, every match |
| `${f^^}`, `${f,,}` | upper, lower case |
| `${#f}` | its length |

`#` cuts from the front and `%` from the back. Doubled, they cut as much as possible.

## Exit status {#bash-errors}

```bash
if grep -q root users.txt; then echo found; fi
mkdir out || { echo "cannot create out" >&2; exit 1; }
echo $?                   # status of the last command: 0 is success
```

`set -euo pipefail` stops the script on errors, unset variables and failures inside a pipe. Error messages belong on standard error: `>&2`.

## Options {#bash-getopts}

```bash
while getopts ":vo:" option; do
  case $option in
    v) verbose=yes ;;
    o) output=$OPTARG ;;          # the colon after o: it takes a value
    *) echo "usage: $0 [-v] [-o FILE]" >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))             # now "$@" holds the rest
```

## Recursion {#bash-recursion}

```bash
walk() {
  local item                      # without local, inner calls overwrite it
  for item in "$1"/*; do
    if [[ -d $item ]]; then walk "$item"; else echo "$item"; fi
  done
}
```

## Testing {#bash-testing}

```bash
got=$(my_function web01)
[[ $got == "expected" ]] && echo pass || echo "FAIL: [$got]"
bash -n script.sh                 # check the syntax without running it
bash -x script.sh                 # show each command as it runs
```

`shellcheck` finds bugs before you run anything. `bats` is a full test runner.

# PowerShell

## Basics {#ps-basics}

A **variable** is a name for a value. It always starts with `$`. `Write-Output` prints something.

```powershell run
$computer = "WS-042"
$alerts = 3

Write-Output "Host: $computer"
"Alerts: $alerts"
'Not swapped: $computer'
```

- **Double quotes** swap `$computer` for its value. **Single quotes** print it exactly as you typed it.
- Text on a line of its own is printed too, so you can leave out `Write-Output`.
- PowerShell skips everything after a `#`. That is a comment.
- Capital letters do not matter in names: `$Alerts` and `$alerts` are the same variable.

Inside quotes, anything longer than a plain variable needs `$( )` round it:

```powershell run
$name = "ana"
"$name has $($name.Length) letters"
"Next year is $(2025 + 1)"
```

`Write-Host` only shows text on the screen. `Write-Output` sends it on, so another command can use it.

## Choosing with if {#ps-if}

`if` runs some lines only when a test is true. The test goes in round brackets, and the lines in curly ones.

```powershell run
$failed = 7

if ($failed -eq 0) {
    "quiet"
} elseif ($failed -lt 5) {
    "a few"
} else {
    "a lot"
}
```

PowerShell tries the tests from top to bottom, and stops at the first one that is true. The tests use words, not signs:

| Test | True when |
| --- | --- |
| `$a -eq $b`, `-ne` | they are equal, they are not |
| `$a -gt $b`, `-ge` | a is more than b, a is at least b |
| `$a -lt $b`, `-le` | a is less than b, a is at most b |
| `$a -in $list` | the list contains a |
| `$list -contains $a` | the same, the other way round |
| `$text -like "web*"` | the text fits a pattern, where `*` means "anything" |
| `$text -match "[0-9]"` | the text fits a [regular expression](#ps-regex) |
| `test1 -and test2`, `-or` | both are true, at least one is |
| `-not $a` | a is false, empty or 0 |

These **ignore capital letters**. Put a `c` in front when they matter: `-ceq`, `-clike`, `-cmatch`.

## Arrays and loops {#ps-loops}

An **array** holds values in order. `foreach` runs the same lines once for each value.

```powershell run
$ports = @(22, 80, 443)

foreach ($port in $ports) {
    "open: $port"
}

"$($ports.Count) ports"
```

The lines inside the curly brackets are repeated. The last line is after them, so it runs once.

A common pattern is to start a counter before the loop and add to it inside:

```powershell run
$ports = @(22, 80, 443)
$low = 0

foreach ($port in $ports) {
    if ($port -lt 100) { $low++ }
}

"$low low ports"
```

| Code | Does |
| --- | --- |
| `$ports[0]`, `$ports[-1]` | the first item, the last item |
| `$ports += 8080` | add to the end |
| `for ($i = 1; $i -le 3; $i++) { }` | loop with 1, 2, 3 |
| `while ($n -gt 0) { }` | loop for as long as the test is true |
| `continue` | skip to the next time round |
| `break` | leave the loop |

Putting `@( )` round a command makes sure you get an array, even when it finds one thing or nothing.

## The pipeline {#ps-pipeline}

A **pipe**, `|`, sends the results of one command into the next. In PowerShell these are **objects**: things with named details, called **properties**. `$_` means "the one we are looking at now".

```powershell run
$services = @(
    [pscustomobject]@{ Name = "Spooler"; Status = "Stopped" }
    [pscustomobject]@{ Name = "EventLog"; Status = "Running" }
    [pscustomobject]@{ Name = "Defender"; Status = "Stopped" }
)

$services |
    Where-Object { $_.Status -eq "Stopped" } |
    Sort-Object Name |
    ForEach-Object { "$($_.Name) is stopped" }
```

Read it one line at a time:

1. `Where-Object` keeps the services that pass the test
2. `Sort-Object` puts them in order of `Name`
3. `ForEach-Object` runs its lines for each one

Put the `|` at the end of a line, so PowerShell knows there is more to come. To build a pipeline, run the first line alone, then add the next.

| Cmdlet | Does |
| --- | --- |
| `Where-Object` | keep the objects that pass a test |
| `ForEach-Object` | run some lines for each object |
| `Select-Object` | pick properties, or a few objects with `-First`, `-Last` and `-Unique` |
| `Sort-Object` | put in order: `-Descending` for biggest first |
| `Group-Object` | put equal values together: gives `Name`, `Count` and `Group` |
| `Measure-Object` | count, `-Sum`, `-Average` |
| `Get-Member` | show which properties the objects have |

For one simple test there is a shorter form: `Where-Object Status -eq "Stopped"`.

## Hashtables {#ps-collections}

A **hashtable** pairs keys with values, so you can look something up by its key.

```powershell run
$names = @{ "4624" = "logon"; "4625" = "failed logon" }

$names["4625"]

if ($names.ContainsKey("9999")) { "found" } else { "not found" }
```

Hashtables are good at counting. `++` adds one, and it works even the first time:

```powershell run
$counts = @{}
foreach ($id in @("4625", "4624", "4625")) {
    $counts[$id]++
}

$counts.GetEnumerator() |
    Sort-Object Value -Descending |
    ForEach-Object { "$($_.Name) seen $($_.Value) times" }
```

A hashtable has no order. `.GetEnumerator()` turns it into a list of `Name` and `Value` pairs, which you can sort.

To sort by two things, describe the first with a hashtable. This is "highest `Value` first, then by `Name`":

```powershell
Sort-Object @{ Expression = "Value"; Descending = $true }, Name
```

| Code | Does |
| --- | --- |
| `[ordered]@{ a = 1; b = 2 }` | a hashtable that keeps its order |
| `$h.Remove("a")` | take a key out |
| `$h.Keys`, `$h.Values` | all the keys, all the values |
| `$list = [System.Collections.Generic.List[string]]::new()` | a list that is quick to add to |
| `$list.Add("x")` | add to that list |

## Functions {#ps-functions}

A **function** is a set of lines with a name. You hand it values through its **parameters**, and it hands something back.

```powershell run
function Get-PortRange {
    param([int]$Port)
    if ($Port -le 1023) {
        return "well-known"
    }
    return "other"
}

Get-PortRange -Port 22
Get-PortRange -Port 8080
```

- The lines inside do not run until you **call** the function, as in `Get-PortRange -Port 22`. There are no brackets or commas in the call.
- `return` ends the function straight away.
- Name functions with a verb, a dash and a noun. `Get-Verb` lists the usual verbs.
- `[int]` and `[string]` say what type a parameter must be. `[string[]]` is an array of text.

A parameter can be required, or have a value to use when none is given:

```powershell run
function Get-Greeting {
    param(
        [Parameter(Mandatory)] [string]$Name,
        [string]$Word = "Hello"
    )
    return "$Word $Name"
}

Get-Greeting -Name "ana"
Get-Greeting -Name "ben" -Word "Welcome"
```

**Everything** a function prints is part of what it returns, not only the `return` line. To throw something away, send it to `Out-Null`. For example, adding to a `HashSet` prints `True` or `False` unless you write `$seen.Add("a") | Out-Null`.

Scripts take parameters the same way, with `param()` at the top.

## Strings {#ps-strings}

| Task | Code |
| --- | --- |
| Split | `$line -split " "` (regex), `$line.Split(",")` (literal) |
| Join | `$items -join ", "` |
| Replace | `$s -replace "^http", "hxxp"` (regex), `$s.Replace(".", "[.]")` (literal) |
| Trim | `$s.Trim()`, `$s.TrimEnd(".", ",")` |
| Case | `$s.ToLower()`, `$s.ToUpper()` |
| Find | `$s.IndexOf("x")`, `$s.Contains("x")` (case-sensitive), `$s -like "*x*"` |
| Format | `"{0}:{1}" -f $name, $line`, `"{0:N1}" -f 37.5`, `"{0,-10}" -f $s` |

In a double-quoted string `$name:` is read as a drive-qualified variable; write `${name}:`. Backtick is the escape character: `` "`t" `` is a tab, `` "`n" `` a newline.

## CSV {#ps-csv}

```powershell
$users = Import-Csv users.csv            # one object per row; properties from the header
$users | Where-Object Role -eq "admin"
$users | Export-Csv report.csv -NoTypeInformation
"a,b`n1,2" | ConvertFrom-Csv
```

Every value is a string. `"False"` is truthy because it is not empty; compare with `-eq "False"` or convert with `[bool]::Parse()`.

## Dates {#ps-dates}

```powershell
$now = Get-Date
[datetime]"2024-09-21"                            # parse ISO text
[datetime]::ParseExact("14/03/2025", "dd/MM/yyyy", $null)
($now - [datetime]"2024-09-21").Days               # a TimeSpan's whole days
$now.AddDays(-90)
$now.ToString("yyyy-MM-dd HH:mm:ss")
Get-Date -Format "HH:mm"
```

## Event logs {#ps-events}

```powershell
Get-WinEvent -FilterHashtable @{ LogName = "Security"; Id = 4625; StartTime = (Get-Date).AddDays(-1) }
Get-WinEvent -FilterHashtable @{ LogName = "System"; Id = 7045 } -MaxEvents 20
$e.TimeCreated; $e.Id; $e.Message
$e.Properties[5].Value                  # a field by position (language-independent)
([xml]$e.ToXml()).Event.EventData.Data  # every field with its name
```

`-FilterHashtable` filters inside the event log service, which is far faster than `Get-WinEvent | Where-Object`. Results come **newest first**: sort by `TimeCreated` for a timeline. When nothing matches, `Get-WinEvent` writes an error; add `-ErrorAction SilentlyContinue` when "nothing" is a normal answer. See [Windows event IDs](#windows-events).

## Regular expressions {#ps-regex}

```powershell
if ($line -match "from (\S+) port") { $Matches[1] }      # $Matches holds the captures
[regex]::Matches($text, "https?://[^\s""'<>]+") | ForEach-Object { $_.Value }
$m = [regex]::Match($text, "(?<user>\w+)@"); $m.Groups["user"].Value
$text -replace "(\d+)\.(\d+)", '$2.$1'                   # single quotes keep $1 for the regex
[regex]::Escape("evil-cdn.example")                      # make text safe to use as a pattern
```

`-match` ignores case; `-cmatch` does not. In a regex, a backslash in a path must be doubled: `'\\Users\\Public\\'`.

## JSON {#ps-json}

```powershell
$alerts = Get-Content alerts.json -Raw | ConvertFrom-Json    # -Raw: one string, not lines
$alerts | Where-Object severity -eq "High"
$obj | ConvertTo-Json -Depth 5                               # the default depth is only 2
```

## Select-String {#ps-select-string}

PowerShell's grep. It returns `MatchInfo` objects with `Filename`, `Path`, `LineNumber`, `Line`, `Pattern` and `Matches`.

```powershell
Select-String -Path logs\*.log -Pattern "203.0.113.50" -SimpleMatch   # literal text
Select-String -Path *.ps1 -Pattern $patterns                          # several patterns
Get-ChildItem -Recurse -Include *.config | Select-String "password"
Select-String -Path app.log -Pattern "error" -CaseSensitive -Context 2
```

`-Pattern` is a regular expression unless you add `-SimpleMatch`; `.` in an IP or domain matches any character.

## Encodings {#ps-encoding}

```powershell
$bytes = [Convert]::FromBase64String($b64)
[Text.Encoding]::Unicode.GetString($bytes)     # UTF-16LE: what -EncodedCommand uses
[Text.Encoding]::UTF8.GetString($bytes)
[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes("whoami"))   # encode for -EncodedCommand
[BitConverter]::ToString($bytes)               # bytes as hex: 48-65-6C
```

## The registry {#ps-registry}

```powershell
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
Get-ItemProperty -Path $run                         # one object, a property per value
(Get-ItemProperty $run).PSObject.Properties | Where-Object Name -notlike "PS*"
Get-ItemPropertyValue -Path $run -Name OneDrive
Set-ItemProperty -Path $run -Name Tool -Value "C:\Tools\tool.exe"
Remove-ItemProperty -Path $run -Name Updater
```

`Get-ItemProperty` adds `PSPath`, `PSParentPath`, `PSChildName`, `PSDrive` and `PSProvider` to the values; skip names starting `PS` when you list them. Before deleting anything in a real incident, export it: `reg export "HKCU\...\Run" run-backup.reg`.

## Objects {#ps-objects}

```powershell
[pscustomobject]@{ Name = "ana"; Port = 22 }       # make your own object
$task.Actions | ForEach-Object { $_.Execute }      # nested objects and lists
$obj.PSObject.Properties                           # every property, by name and value
$users | Select-Object Name, @{ Name = "Days"; Expression = { ((Get-Date) - $_.LastLogon).Days } }
```

A calculated property (`@{ Name = ...; Expression = { ... } }`) adds a column on the fly.

## Hashing {#ps-hashing}

```powershell
Get-FileHash .\sample.exe -Algorithm SHA256        # Hash (upper-case hex), Path, Algorithm
Get-ChildItem site -File | Get-FileHash | Export-Csv baseline.csv -NoTypeInformation
```

`-eq` ignores case, so upper and lower-case hex compare equal.

## switch {#ps-switch}

```powershell
switch -Regex ($name) {
    '\.ps1$'        { "script"; break }
    '\.(exe|dll)$'  { "program"; break }
    default         { "other" }
}
```

Every matching branch runs unless you `break`. Other modes: `-Wildcard`, `-CaseSensitive`, `-File path`. Given a list, `switch` handles each item in turn. There, `break` stops the whole `switch`, and `continue` moves on to the next item:

```powershell run
switch (1, 2, 3) {
    2       { "two"; continue }
    default { "other: $_" }
}
```

## Errors {#ps-errors}

```powershell
try {
    Get-Item missing.txt -ErrorAction Stop   # makes the error catchable
}
catch [System.Management.Automation.ItemNotFoundException] {
    "not there"
}
catch {
    $_.Exception.Message
}
finally {
    "always"
}

throw "bad port"                             # stop with a message
throw [System.ArgumentException]::new("bad port")
```

## Classes and enums {#ps-classes}

```powershell
class Machine {
    [string]$Name
    [int[]]$Ports = @()
    static [int]$Total = 0                    # belongs to the class

    Machine([string]$name) {                  # constructor
        $this.Name = $name
        [Machine]::Total++
    }

    [void] Open([int]$port) { $this.Ports += $port }
    [string] ToString() { return $this.Name } # used by "$machine"
}

class Server : Machine {                      # a child of Machine
    Server([string]$name) : base("srv-$name") { }
}

$m = [Machine]::new("web01")

enum Severity { Low = 1; Medium = 5; High = 9 }
[Severity]::High -gt [Severity]::Low          # True
[int][Severity]::High                         # 9
```

- Properties always need `$this.` inside the class.
- Only `return` sends a value out of a method.
- `([Parent]$this).Method()` calls the parent's version.
- Inherit from `System.Exception` to make your own error type.

## Checking input {#ps-validation}

```powershell
param(
    [Parameter(Mandatory)] [ValidateNotNullOrEmpty()] [string]$Name,
    [ValidateRange(1, 65535)] [int]$Port = 443,
    [ValidateSet("open", "closed")] [string]$State = "open",
    [ValidatePattern('^\d+\.\d+$')] [string]$Version
)
```

Put `[Parameter(ValueFromPipeline)]` on a parameter and add a `process { }` block to accept pipeline input one item at a time.

## Recursion {#ps-recursion}

```powershell
function Measure-Tree($tree) {
    $total = 0
    foreach ($item in $tree.Values) {
        if ($item -is [hashtable]) { $total += Measure-Tree $item } else { $total++ }
    }
    $total
}
```

## Stacks and queues {#ps-structures}

```powershell
$stack = [System.Collections.Generic.Stack[string]]::new()
$stack.Push("a"); $stack.Pop(); $stack.Peek()        # newest first
$queue = [System.Collections.Generic.Queue[string]]::new()
$queue.Enqueue("a"); $queue.Dequeue()                # oldest first
$seen = [System.Collections.Generic.HashSet[string]]::new()
$seen.Add("a")                                       # False if already there
```

Adding to an array with `+=` copies it every time. For thousands of items, use `List`.

## Testing {#ps-testing}

```powershell
if ((Get-Kind "a.exe") -ne "program") { throw "a.exe should be a program" }
```

For real projects, use Pester: `Describe "Get-Kind" { It "knows programs" { Get-Kind "a.exe" | Should -Be "program" } }`.

## Bytes {#ps-bytes}

```powershell
$bytes = [Convert]::FromBase64String($text)
$bytes = [System.Text.Encoding]::UTF8.GetBytes("text")
$text = -join ($bytes | ForEach-Object { [char]($_ -bxor 0x21) })
"{0:x2}" -f 255                                      # ff
[Convert]::ToInt32("ff", 16)                         # 255
```

# Linux

## Accounts {#linux-accounts}

`/etc/passwd` has one line per account, seven fields separated by `:`:

```text
deploy:x:1001:1001:Deploy user:/home/deploy:/bin/bash
name  :pw:UID :GID :comment    :home        :shell
```

- **UID 0** is root, whatever the name. A second UID 0 account is a backdoor.
- Service accounts should have `/usr/sbin/nologin` or `/bin/false` as their shell.
- Password hashes live in `/etc/shadow`, readable only by root. The `x` in `passwd` points there.
- `sudo -l` lists what a user may run as root; `/etc/sudoers` and `/etc/sudoers.d/` grant it.

## Permissions {#linux-permissions}

`ls -l` shows `-rwsr-xr-x`: type, then read/write/execute for owner, group and others.

| Mode | Means | Risk |
| --- | --- | --- |
| `644` | owner writes, everyone reads | normal for files |
| `600` | owner only | keys, secrets |
| `666` / `777` | everyone writes | anyone can change it |
| `4755` | setuid: runs as the file's owner | a bug in it runs as root |
| `2755` | setgid: runs as the file's group | |
| `1777` | sticky folder: only owners delete their files | normal for `/tmp` |

## Persistence {#linux-persistence}

Where attackers make sure they come back, and where to look:

| Technique | Where | ATT&CK |
| --- | --- | --- |
| Cron jobs | `/etc/crontab`, `/etc/cron.*/`, `/var/spool/cron/` | T1053.003 |
| systemd services and timers | `/etc/systemd/system/`, `~/.config/systemd/user/` | T1543.002, T1053.006 |
| SSH keys | `~/.ssh/authorized_keys`, `/root/.ssh/authorized_keys` | T1098.004 |
| Extra accounts | `/etc/passwd` (UID 0), `/etc/sudoers.d/` | T1136.001 |
| Shell start-up | `~/.bashrc`, `~/.profile`, `/etc/profile.d/` | T1546.004 |
| Preloading | `/etc/ld.so.preload` | T1574.006 |

Signs of malice: commands running from `/tmp`, `/var/tmp` or `/dev/shm`; `curl` or `wget` piped into a shell; base64 that decodes to more commands; running binaries whose file was deleted (`ls -l /proc/*/exe | grep deleted`).

## SSH hardening {#linux-ssh}

Key `sshd_config` settings:

| Setting | Safe value | Why |
| --- | --- | --- |
| `PermitRootLogin` | `no` | log in as a user, then `sudo` |
| `PasswordAuthentication` | `no` | keys only: no password guessing |
| `PermitEmptyPasswords` | `no` | |
| `MaxAuthTries` | `3` or `4` | slows guessing |
| `X11Forwarding` | `no` | less attack surface |
| `AllowUsers` / `AllowGroups` | named accounts | allow-list who may log in |

Keywords are case-insensitive and **the first value wins**, including values from `Include`d files. `sshd -T` prints the configuration actually in effect.

## Process trees {#linux-processes}

`ps -eo pid,ppid,user,comm` lists every process with its parent, and `pstree -p` draws the tree. Look for a web server or database that has started a shell, and for programs running from `/tmp` or marked `(deleted)`.

# Windows

## Services {#windows-services}

`Get-Service` shows `Status` (Running, Stopped) and `StartType` (Automatic, Manual, Disabled). Security-relevant ones:

| Service | What it is |
| --- | --- |
| `WinDefend` | Microsoft Defender Antivirus |
| `mpssvc` | Windows Defender Firewall |
| `EventLog` | Windows Event Log: stopping it blinds you |
| `Sense` | Defender for Endpoint sensor |
| `RemoteRegistry` | remote registry access; disabled on Windows 10 and 11 unless somebody turns it on |

A new service (event 7045) whose binary sits in a user-writable folder is a classic persistence and privilege-escalation trick. Contain with `Stop-Service` and `Set-Service -StartupType Disabled`.

## Processes {#windows-processes}

Most Windows programs live in `C:\Windows\System32` and `C:\Program Files`, and `explorer.exe` in `C:\Windows` itself. Be suspicious of:

- executables in `C:\Users\Public\`, `%TEMP%` (`\AppData\Local\Temp\`), `C:\ProgramData\` or the root of a drive. One honest exception is Microsoft Defender, in `C:\ProgramData\Microsoft\Windows Defender\Platform\`
- near-miss names: `svch0st.exe`, `lsasss.exe`, `explore.exe`
- `svchost.exe` without `-k`, or running from anywhere but `System32`
- PowerShell with `-enc`, `-w hidden`, `-nop` or a download cradle (`IEX (New-Object Net.WebClient).DownloadString(...)`)

`Get-CimInstance Win32_Process` includes the full `CommandLine` and `ParentProcessId`, which `Get-Process` lacks in Windows PowerShell 5.1.

## Windows Firewall {#windows-firewall}

The firewall log (`%windir%\System32\LogFiles\Firewall\pfirewall.log`, when logging is on) records `ALLOW` and `DROP` per connection, with a `#Fields:` header naming the columns. Ports worth knowing: 135 (RPC), 137 to 139 (NetBIOS), 445 (SMB), 3389 (RDP), 5985/5986 (WinRM), 22 (SSH).

```powershell
Get-NetFirewallRule -Enabled True -Direction Inbound -Action Allow
New-NetFirewallRule -DisplayName "Block 203.0.113.77" -Direction Inbound -RemoteAddress 203.0.113.77 -Action Block
```

## Event IDs {#windows-events}

| Log | ID | Event |
| --- | --- | --- |
| Security | 4624 | successful logon (see logon type) |
| Security | 4625 | failed logon |
| Security | 4634 / 4647 | logoff |
| Security | 4648 | logon with explicit credentials (runas) |
| Security | 4672 | special privileges assigned (an admin logon) |
| Security | 4688 | process created (with command line, if enabled) |
| Security | 4720 | user account created |
| Security | 4722 / 4725 | account enabled / disabled |
| Security | 4728 / 4732 / 4756 | member added to a global / local / universal group |
| Security | 4740 | account locked out |
| Security | 1102 | the audit log was cleared |
| System | 7045 | a service was installed |
| System | 7036 | a service changed state |
| PowerShell/Operational | 4104 | script block logged |

Logon types: 2 interactive (at the keyboard), 3 network (file shares), 4 batch, 5 service, 7 unlock, 10 remote interactive (RDP), 11 cached credentials.

In 4624, 4625, 4720 and 4732 messages the first `Account Name` belongs to the *Subject* (who reported or did it); the account the event is about comes later.

## Persistence {#windows-persistence}

| Technique | Where | ATT&CK |
| --- | --- | --- |
| Run keys | `HKCU\` and `HKLM\Software\Microsoft\Windows\CurrentVersion\Run` (and `RunOnce`) | T1547.001 |
| Startup folder | `shell:startup`, `shell:common startup` | T1547.001 |
| Scheduled tasks | `Get-ScheduledTask`, `C:\Windows\System32\Tasks\` | T1053.005 |
| Services | `Get-Service`, event 7045 | T1543.003 |
| WMI subscriptions | `Get-CimInstance -Namespace root\subscription -ClassName __EventConsumer` | T1546.003 |
| Accounts | new local users, group changes (4720, 4732) | T1136.001, T1098 |

Sysinternals **Autoruns** lists all of these and more in one place. Disable or export before deleting, so evidence survives.

## Accounts and groups {#windows-accounts}

```powershell
Get-LocalUser | Select-Object Name, Enabled, LastLogon
Get-LocalGroupMember -Group Administrators
Disable-LocalUser -Name svc_update
Remove-LocalGroupMember -Group Administrators -Member "KESTREL\helpdesk2"
```

Keep local Administrators small and fixed; manage it centrally (Group Policy Restricted Groups or Intune) and rotate the built-in admin password with LAPS. Compare member names in full, `DOMAIN\name`: matching only the part after `\` lets a look-alike domain through.

## Credentials in files {#windows-credentials}

Where plaintext credentials hide on Windows estates:

- scripts: `$password = "..."`, `ConvertTo-SecureString "..." -AsPlainText`, `net use ... /user:NAME PASSWORD`
- Group Policy Preferences XML in SYSVOL with a `cpassword` attribute: encrypted with an AES key Microsoft published, so effectively plaintext (fixed going forward by MS14-025, but old files remain)
- `unattend.xml` and `sysprep.xml` from imaging
- `web.config` connection strings, PowerShell history (`ConsoleHost_history.txt`)

Use a secret store instead: `Microsoft.PowerShell.SecretManagement`, Windows Credential Manager, or `Get-Credential` at run time. `Export-Clixml` of a credential is protected with DPAPI for the same user on the same machine only.

# Networking

## Address ranges {#networking-ranges}

| Range | Use |
| --- | --- |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | private networks (RFC 1918) |
| `127.0.0.0/8` | loopback |
| `169.254.0.0/16` | link-local (no DHCP answer) |
| `100.64.0.0/10` | carrier-grade NAT |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | documentation only (RFC 5737): never routed, safe for examples |

`172.16.0.0/12` runs from `172.16.0.0` to `172.31.255.255`; `172.15.x.x` and `172.32.x.x` are public.

# Malware analysis

## Working safely {#malware-safety}

The samples in Breakpoint are invented and do nothing. Real ones are not. If you study them:

- Use an isolated virtual machine with no shared folders and no route to your network. Take a snapshot first and roll back after.
- Treat a sample as **data**. Read it, decode it, search it. Do not pass it to `eval`, `exec`, `source` or `Invoke-Expression`.
- Store it in a password-protected archive, with an ending that nothing opens by accident.
- Do not upload work samples to public sites without permission. Attackers watch for their own files.
- Defang addresses in notes and reports.

The addresses used here are reserved for documentation: `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` and names ending in `.example`.

## Static analysis {#malware-static}

Looking at a file without running it, in the usual order:

| Step | Question | Tools |
| --- | --- | --- |
| Hash | Has anyone seen it? | `sha256sum`, `Get-FileHash` |
| Type | What is it really? | first bytes, `file`, `xxd -l 16` |
| Strings | What does it mention? | `strings -n 8` |
| Entropy | Is it packed? | above 7 bits per byte is suspicious in a program, and normal in a ZIP or a picture |
| Structure | Do the headers make sense? | `struct`, `pefile`, `readelf` |
| Config | Where does it call? | Base64, XOR, zlib |

First bytes worth knowing: `4d 5a` (MZ, Windows program), `7f 45 4c 46` (ELF, Linux program), `50 4b 03 04` (ZIP and Office files), `25 50 44 46` (PDF), `23 21` (script).

Common ways to hide text: Base64, one-byte or repeating XOR, reversed strings, character codes, joined pieces, letters picked from a longer string. None of them is encryption.

## Indicators {#malware-iocs}

An indicator of compromise (IOC) is something you can search for. From easiest for an attacker to change to hardest:

1. file hashes
2. IP addresses
3. domain names
4. file paths, registry keys and user agents
5. tools and habits, such as a call home every 60 seconds

Normalise before you compare: lower case, refanged, no repeats. Leave out internal addresses and shared services, or you will block yourself.

## Writing detection rules {#malware-rules}

```text
rule lab_loader
{
    strings:
        $name = "loader v2"
        $head = { 42 50 ?? 31 }
    condition:
        all of them
}
```

YARA rules match bytes in files, and Sigma rules do the same for log events. A good rule asks for several features that rarely appear together. Test it against ordinary files as well as samples, because a noisy rule is soon ignored.

# Vulnerabilities and secure alternatives

## Library reference {#library-reference}

Common calls that are dangerous with untrusted input, and what to use instead.

### Python

| Risky | Why | Use instead |
| --- | --- | --- |
| `eval(text)`, `exec(text)` | runs any code | `ast.literal_eval` for literals, `json.loads` for data |
| `pickle.loads`, `shelve`, `marshal` | loading runs code | `json`; sign data with `hmac` if it must round-trip |
| `yaml.load(text)` (PyYAML < 5.1), `yaml.full_load` (< 5.4), `yaml.unsafe_load` | builds arbitrary objects (CVE-2017-18342, CVE-2020-14343) | `yaml.safe_load` |
| `subprocess.run(cmd, shell=True)`, `os.system`, `os.popen` | the shell runs injected commands | `subprocess.run([...])` with a list |
| SQL built with f-strings, `%` or `+` | SQL injection | `cursor.execute(sql, params)` |
| `xml.etree`, `xml.dom.minidom`, `lxml` defaults on untrusted XML | entity expansion, external entities | `defusedxml` |
| `tarfile.extractall()` without a filter | `../` member names write outside the folder | `extractall(filter="data")` (Python 3.12+; the default from 3.14) |
| `random` for tokens or passwords | predictable | `secrets.token_urlsafe()`, `secrets.choice()` |
| `hashlib.md5` / `sha1` / `sha256` for passwords | fast to brute-force | `argon2-cffi`, `bcrypt` or `hashlib.scrypt` |
| `==` on signatures or tokens | timing leak | `hmac.compare_digest` |
| `requests.get(url, verify=False)` | no TLS check: anyone in the middle wins | keep `verify=True`; pass a CA bundle if needed |
| `tempfile.mktemp()` | name can be taken before you open it | `tempfile.mkstemp()`, `NamedTemporaryFile()` |
| `jwt.decode(token, key)` without `algorithms=` (old PyJWT) | algorithm confusion | `jwt.decode(token, key, algorithms=["HS256"])` (PyJWT 2.x requires it) |
| `jinja2.Template(...)` with `autoescape=False` for HTML | cross-site scripting | `Environment(autoescape=select_autoescape())` |
| `os.path.join(base, user_path)` without a check | path traversal | normalise, then check it stays under `base` |

### Bash

| Risky | Why | Use instead |
| --- | --- | --- |
| `eval "$input"`, `bash -c "$input"` | runs input as code | validate, then pass as arguments |
| unquoted `$var`, `$(ls)` loops | splitting and globbing | `"$var"`, `for f in dir/*` |
| `curl ... \| sh` | runs whatever the server sends today | download, check a hash or signature, then run |
| fixed names in `/tmp` | symlink and race attacks | `mktemp`, `trap ... EXIT` |
| `chmod 777` | anyone can change it | the narrowest mode that works (`750`, `640`) |
| secrets in arguments (`mysql -pSecret`) | visible in `ps` and shell history | environment variables, config files with `600`, or stdin |
| no `set -euo pipefail` | errors are ignored and the script carries on | set it, and handle expected failures explicitly |

### PowerShell

| Risky | Why | Use instead |
| --- | --- | --- |
| `Invoke-Expression` / `iex` | runs strings as code | call commands directly; splat parameters with `@params` |
| `ConvertTo-SecureString "..." -AsPlainText` | the secret is in the script | `Get-Credential`, `SecretManagement` vaults |
| `-ExecutionPolicy Bypass` as a "fix" | execution policy is a safety catch, not a security boundary | sign scripts; use App Control for Business (once called WDAC) or AppLocker for enforcement |
| `Start-Process` / `cmd /c` with built strings | command injection | pass `-ArgumentList` as an array; validate input |
| `-match`, `-eq`, `-like` in security checks | case-insensitive by default | `-cmatch`, `-ceq`, `-clike` when case matters |
| `Invoke-WebRequest ... \| iex` | a download cradle | download, verify `Get-FileHash` or the signature, then run |
| `Set-StrictMode` off | typos become silent `$null` | `Set-StrictMode -Version Latest` |

Defensive features worth turning on: script block logging (event 4104), module logging, transcription, Constrained Language Mode under App Control for Business, and Just Enough Administration (JEA) for delegated tasks. AMSI lets antivirus inspect scripts, including decoded `-EncodedCommand` content, before they run.

## SQL injection {#vuln-sql-injection}

**CWE-89.** User input pasted into SQL text changes the query's structure: `' OR '1'='1` turns "this user" into "every user", and `UNION SELECT` reads other tables.

**Fix:** parameterised queries. The SQL text is fixed and values travel separately, so quotes in the input are just characters.

```python
conn.execute("SELECT name, role FROM users WHERE name = ?", (name,))
```

Escaping quotes by hand, blocklisting words such as `OR` and stored procedures that build dynamic SQL all fail eventually. ORMs (SQLAlchemy, Django) parameterise for you unless you use their raw-SQL escape hatches. Identifiers (table or column names) cannot be parameters: choose them from an allow-list.

## Path traversal {#vuln-path-traversal}

**CWE-22.** A file name from a request, joined onto a folder, can climb out of it with `../` or replace it with an absolute path.

**Fix:** resolve the path fully (normalise `..`, follow symlinks), then check it is still inside the allowed folder, using a separator-aware test:

```python
BASE = os.path.realpath("/srv/files")       # both sides must be real paths
full = os.path.realpath(os.path.join(BASE, requested))
if os.path.commonpath([full, BASE]) != BASE:
    raise ValueError("outside the folder")
```

Better still, never accept paths: accept an ID and look the file up on the server. The same bug in archive extraction is called **Zip Slip**: check every member name before writing it.

## Command injection {#vuln-command-injection}

**CWE-78** (OS command injection) and **CWE-88** (argument injection). Building a command line as a string and handing it to a shell (`shell=True`, `os.system`, `eval`, `bash -c`, `Invoke-Expression`) lets `;`, `|`, `&&`, `` ` `` and `$( )` start new commands. Even without a shell, a value that starts with `-` can become an option (`-oProxyCommand=...`).

**Fix:**

1. Do not use a shell: pass a list of arguments (`subprocess.run([...])`, direct cmdlet calls in PowerShell).
2. Validate the value against an allow-list (an IP with `ipaddress`, a hostname with a strict regex, a name with `^[A-Za-z0-9_-]{1,32}$`).
3. End options with `--` where the tool supports it.

## Vulnerable dependencies {#vuln-dependencies}

Most code in an application is someone else's. Known-vulnerable versions are published in advisory databases; **OSV** (osv.dev) aggregates GitHub, PyPI, npm, Go and distribution advisories in one format.

| Ecosystem | Audit tool |
| --- | --- |
| Python | `pip-audit`, `osv-scanner` |
| JavaScript | `npm audit`, `osv-scanner` |
| Containers | `trivy`, `grype` |
| Anything | Dependabot or Renovate pull requests |

Advisories used in the dependency-audit level, all checked against OSV:

| Package | Advisory | Fixed in | Problem |
| --- | --- | --- | --- |
| PyYAML | CVE-2017-18342 | 5.1 | `yaml.load()` could run code from untrusted input |
| PyYAML | CVE-2020-14343 | 5.4 | code execution through `full_load` / `FullLoader` |
| requests | CVE-2023-32681 | 2.31.0 | `Proxy-Authorization` header leaked on redirects |
| Jinja2 | CVE-2024-22195 | 3.1.3 | cross-site scripting through the `xmlattr` filter |
| urllib3 | CVE-2023-43804 | 2.0.6 (and 1.26.17) | `Cookie` header kept on cross-origin redirects |
| Pillow | CVE-2023-50447 | 10.2.0 | code execution through `PIL.ImageMath.eval` |
| cryptography | CVE-2023-0286 | 39.0.1 | type confusion in X.400 address handling in the bundled OpenSSL |
| PyJWT | CVE-2022-29217 | 2.4.0 | key confusion through non-blocklisted public key formats |
| setuptools | CVE-2024-6345 | 70.0.0 | code execution through `package_index` download functions |

Pin exact versions (`==`, or a lock file with hashes: `pip install --require-hashes`), update on a schedule, and match package names exactly: `pillow-heif` is not `pillow`, and typo-squatted names (`reqeusts`) are a known attack.

## Hard-coded secrets {#vuln-secrets}

**CWE-798.** Keys, passwords and tokens committed to source control are found by automated scanners within minutes of a push to a public repository, and stay in git history after the file is "fixed".

**Fix:**

- Keep secrets out of code: environment variables, a secret manager (Vault, AWS Secrets Manager, Azure Key Vault), or `SecretManagement` in PowerShell.
- Scan before commit and in CI: `gitleaks`, `trufflehog`, GitHub secret scanning with push protection.
- When a secret leaks, **rotate it**. Deleting the commit is not enough.

Recognisable shapes: AWS access key IDs start `AKIA` plus 16 upper-case letters or digits; private keys start `-----BEGIN ... PRIVATE KEY-----`; GitHub tokens start `ghp_` or `github_pat_`.

## Timing attacks {#vuln-timing}

**CWE-208.** Comparing a secret with `==` stops at the first different character, so a wrong guess that starts correctly takes slightly longer. Over many requests an attacker can recover the secret one character at a time.

**Fix:** constant-time comparison for anything secret: `hmac.compare_digest(a, b)` or `secrets.compare_digest` in Python, `CryptographicOperations.FixedTimeEquals` in .NET. For webhook signatures, also verify the **raw** request body: re-serialising JSON changes the bytes that were signed.

## JSON Web Tokens {#vuln-jwt}

A JWT is `header.payload.signature`, each part base64url-encoded without padding. Anyone can read the payload; the signature only proves it was not changed.

| Attack | How | Defence |
| --- | --- | --- |
| `alg: none` | strip the signature and claim no algorithm | pin the accepted algorithm on the server |
| Algorithm confusion | sign with HS256 using the server's RSA **public** key as the secret | pin the algorithm; keep key types separate (CVE-2022-29217 in PyJWT) |
| Weak HMAC secret | brute-force it offline from one token | 256 bits of random secret (`secrets.token_bytes(32)`) |
| Missing expiry check | reuse an old token forever | check `exp`, `nbf`, `aud` and `iss` |
| Sensitive data in the payload | it is only encoded, not encrypted | keep secrets out, or use JWE |

With PyJWT: `jwt.decode(token, key, algorithms=["HS256"], audience="...")`.

## Shell quoting {#vuln-shell-quoting}

Unquoted variables in shell scripts are code. A file name with a space becomes two arguments, `*` becomes every file in the folder, and a leading `-` becomes an option. In a clean-up script (`rm -rf $dir/$name`) an empty or space-filled variable can delete far more than intended.

**Fix:** quote every expansion (`"$var"`, `"$@"`), loop over globs instead of `ls`, put `--` before file arguments, and run ShellCheck (SC2086 unquoted expansion, SC2045 iterating over `ls`).

## Insecure temporary files {#vuln-tempfiles}

**CWE-377.** A predictable name in a shared folder (`/tmp/report.txt`) lets another local user create it first, or create a symlink with that name pointing at a file you can write but they cannot. A script running as root then overwrites `/etc/shadow` or reads their file.

**Fix:** let the system pick an unpredictable name and create the file atomically with private permissions: `mktemp` in shell, `tempfile.mkstemp()` or `NamedTemporaryFile()` in Python, `[IO.Path]::GetTempFileName()` or `New-TemporaryFile` in PowerShell. Clean up with `trap ... EXIT` or `try`/`finally`.
