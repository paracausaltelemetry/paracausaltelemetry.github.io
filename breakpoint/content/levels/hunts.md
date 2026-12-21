@@@ level bh-01
title: Nine beats ten
lang: python
act: 1
concepts: sorting, types
read: python-collections, python-basics

## brief

**Ticket:** "The worst alert should be at the top. Yesterday a 10 was at the bottom."

The script reads `score name` lines and prints them, highest score first. Alerts with the same score go in name order.

## files

```stdin
4 port-scan
9 new-admin
4 failed-login
7 macro
```

```stdin case=ten
9 new-admin
10 ransom-note
2 port-scan
```

```stdin case=hundred
100 domain-admin
20 macro
3 port-scan
20 beacon
```

## starter

```python starter
import sys

alerts = []
for line in sys.stdin:
    score, name = line.split()
    alerts.append((score, name))

alerts.sort(key=lambda alert: alert[1])
alerts.sort(key=lambda alert: alert[0], reverse=True)

for score, name in alerts:
    print(score, name)
```

## solution

```python solution
import sys

alerts = []
for line in sys.stdin:
    score, name = line.split()
    alerts.append((int(score), name))

alerts.sort(key=lambda alert: alert[1])
alerts.sort(key=lambda alert: alert[0], reverse=True)

for score, name in alerts:
    print(score, name)
```

## hints

- The example only has scores below 10. Try it with a 10.
- What type is `score` after `split()`?
- Text is compared one character at a time, so `"9"` comes after `"10"`. Convert with `int()`.

## debrief

Anything read from a file or typed by a person is text. Convert it as soon as it arrives, not when it causes trouble.

## check

- case main: single-digit scores
- case ten: a score of 10
- case hundred: one, two and three digits

@@@ level bh-02
title: Two in a row
lang: python
act: 1
concepts: loops, changing a list
read: python-collections

## brief

**Ticket:** "The clean-up script misses some internal addresses. Running it twice gets a few more."

The script reads one address per line and prints those that do not start with `10.`, then how many it removed.

## files

```stdin
10.0.4.2
203.0.113.9
10.0.4.7
198.51.100.4
```

```stdin case=pair
203.0.113.9
10.0.4.2
10.0.4.7
198.51.100.4
```

```stdin case=many
10.0.4.1
10.0.4.2
10.0.4.3
10.0.4.4
192.0.2.7
```

## starter

```python starter
import sys

addresses = sys.stdin.read().split()
before = len(addresses)

for address in addresses:
    if address.startswith("10."):
        addresses.remove(address)

for address in addresses:
    print(address)
print("removed", before - len(addresses))
```

## solution

```python solution
import sys

addresses = sys.stdin.read().split()
before = len(addresses)

for address in addresses[:]:
    if address.startswith("10."):
        addresses.remove(address)

for address in addresses:
    print(address)
print("removed", before - len(addresses))
```

## hints

- It works while internal addresses are spread out. What if two are next to each other?
- Removing an item moves everything after it one place to the left, but the loop still steps to the right.
- Loop over a copy (`addresses[:]`), or build a new list of the ones to keep.

## debrief

Do not change a list while you loop over it. Building a new list, `[a for a in addresses if ...]`, is shorter and faster too.

## check

- case main: internal addresses spread out
- case pair: two in a row
- case many: four in a row

@@@ level bh-03
title: Night cover
lang: python
act: 1
concepts: comparisons, time
read: python-basics, python-functions

## brief

**Ticket:** "Nobody gets paged at night, even though the night shift is set up correctly."

Input is a shift (`start end`, whole hours) followed by the hours at which alerts arrived. A shift includes its start hour but not its end hour. A shift of `22 6` runs through midnight.

Print `page` or `queue` for each alert.

## files

```stdin
9 17
8
9
16
17
```

```stdin case=night
22 6
21
22
23
0
5
6
```

```stdin case=late
18 2
17
18
1
2
12
```

## starter

```python starter
import sys

lines = sys.stdin.read().splitlines()
start, end = [int(n) for n in lines[0].split()]


def on_shift(hour):
    return start <= hour < end


for line in lines[1:]:
    hour = int(line)
    print(hour, "page" if on_shift(hour) else "queue")
```

## solution

```python solution
import sys

lines = sys.stdin.read().splitlines()
start, end = [int(n) for n in lines[0].split()]


def on_shift(hour):
    if start > end:
        return hour >= start or hour < end
    return start <= hour < end


for line in lines[1:]:
    hour = int(line)
    print(hour, "page" if on_shift(hour) else "queue")
```

## hints

- Work through a `22 6` shift by hand, with an alert at 23.
- No hour is both at least 22 and below 6.
- When `start` is greater than `end`, the hour is on shift if it is at least `start` **or** below `end`.

## debrief

Ranges that wrap round catch everyone: midnight, the end of the year, compass bearings. Always test one that crosses the edge.

## check

- case main: a day shift
- case night: a shift through midnight
- case late: an evening shift that ends at 2

@@@ level bh-04
title: Next-door neighbours
lang: python
act: 1
concepts: matching addresses, ipaddress
read: python-ipaddress, networking-ranges

## brief

**Ticket:** "We isolated the lab network and a server in another building went offline."

The first line is the network to isolate, in the form `10.0.1`, which means `10.0.1.0` to `10.0.1.255`. The rest are hosts. Print each host in that network, then the total.

## files

```stdin
10.0.1
10.0.1.4
10.0.2.8
10.0.1.77
```

```stdin case=neighbour
10.0.1
10.0.1.4
10.0.10.5
10.0.133.7
10.0.1.200
```

```stdin case=short
192.0.2
192.0.2.1
192.0.20.1
192.0.21.9
```

## starter

```python starter
import sys

lines = sys.stdin.read().split()
network = lines[0]
count = 0

for host in lines[1:]:
    if host.startswith(network):
        print("isolate", host)
        count += 1

print("total", count)
```

## solution

```python solution
import sys

lines = sys.stdin.read().split()
network = lines[0] + "."
count = 0

for host in lines[1:]:
    if host.startswith(network):
        print("isolate", host)
        count += 1

print("total", count)
```

## hints

- Which other networks begin with the characters `10.0.1`?
- `10.0.10.5` and `10.0.133.7` both start with `10.0.1`.
- Include the dot that ends the network part, or use the `ipaddress` module.

## debrief

Addresses are numbers that happen to be written as text. For anything beyond a quick script, use `ipaddress.ip_address(host) in ipaddress.ip_network("10.0.1.0/24")`.

## check

- case main: networks that look different
- case neighbour: networks that look alike
- case short: a different range

@@@ level bh-05
title: Always zero
lang: bash
act: 1
concepts: pipes, subshells
read: bash-pipes, bash-loops

## brief

**Ticket:** "It lists the failed logins, then says there were none."

The script prints the user from each `FAIL` line in `auth.log`, then a total.

## files

```file auth.log
OK alice
OK bob
OK carol
```

```file auth.log case=three
OK alice
FAIL root
FAIL admin
OK bob
FAIL root
```

```file auth.log case=one
FAIL guest
```

## starter

```bash starter
#!/bin/bash
count=0

grep '^FAIL' auth.log | while read -r _ user; do
  echo "failed: $user"
  count=$((count + 1))
done

echo "total: $count"
```

## solution

```bash solution
#!/bin/bash
count=0

while read -r _ user; do
  echo "failed: $user"
  count=$((count + 1))
done < <(grep '^FAIL' auth.log)

echo "total: $count"
```

## hints

- The names are right and the total is wrong. So the loop runs, but its `count` gets lost.
- Each part of a pipe runs in its own copy of the shell. Changes to variables there disappear when it ends.
- Feed the loop without a pipe: `done < <(grep ...)`.

## debrief

The same trap catches `cd`, `exit` and arrays inside a piped loop. ShellCheck reports it as SC2031.

## check

- case main: no failures
- case three: three failures
- case one: a single failure

@@@ level bh-06
title: Eight in the morning
lang: bash
act: 1
concepts: arithmetic, number bases
read: bash-arithmetic

## brief

**Ticket:** "The hourly report works all night, then breaks at 8 and 9."

The script takes times such as `07:30` and prints how many minutes past midnight each one is.

## files

```args
01:30
07:05
12:45
```

```args case=eight
08:00
09:15
```

```args case=minutes
10:08
23:09
00:00
```

## starter

```bash starter
#!/bin/bash
for time in "$@"; do
  hour=${time%:*}
  minute=${time#*:}
  echo "$time is minute $((hour * 60 + minute))"
done
```

## solution

```bash solution
#!/bin/bash
for time in "$@"; do
  hour=${time%:*}
  minute=${time#*:}
  echo "$time is minute $((10#$hour * 60 + 10#$minute))"
done
```

## hints

- Run it with `08:00` and read the error.
- In Bash arithmetic, a number that starts with 0 is read as octal (base 8), which has no 8 or 9.
- Write `10#$hour` to say the number is in base 10. Minutes need it too.

## debrief

It can also go wrong silently: `010` is 8, not 10. Dates and times are full of leading zeros, so use `10#` whenever you do sums with them.

## check

- case main: hours before 8
- case eight: 8 and 9 in the morning
- case minutes: 8 and 9 in the minutes

@@@ level bh-07
title: Lookalikes
lang: bash
act: 1
concepts: grep, fixed strings
read: bash-grep, bash-quoting

## brief

**Ticket:** "The report blames 10.0.0.1 for 400 requests. It made three."

The script takes an address and counts the lines in `access.log` that came from it. The address is the first word of each line.

## files

```file access.log
10.0.0.1 GET /
10.0.0.1 GET /login
192.0.2.7 GET /
```

```file access.log case=longer
10.0.0.1 GET /
10.0.0.100 GET /
10.0.0.17 GET /admin
110.0.0.1 GET /
```

```file access.log case=dots
10.0.0.1 GET /
10.0.021 GET /
198.51.100.4 GET /from/10.0.0.1
10.0.0.1 GET /logout
```

```args
10.0.0.1
```

## starter

```bash starter
#!/bin/bash
address=$1
count=$(grep -c "$address" access.log)
echo "$address: $count"
```

## solution

```bash solution
#!/bin/bash
address=$1
count=$(awk -v ip="$address" '$1 == ip { n++ } END { print n + 0 }' access.log)
echo "$address: $count"
```

## hints

- `grep` finds the text anywhere in the line, including inside a longer address.
- In a pattern, `.` matches any character. That is a second problem.
- Compare the first word exactly. `awk '$1 == ip'` does it, with `-v ip="$address"` to pass the value in.

## debrief

`grep -F` turns off patterns and `-w` matches whole words, but both still search the whole line. When you mean a field, compare the field.

## check

- case main: addresses that look different
- case longer: longer addresses that contain it
- case dots: odd text, and the address inside a path

@@@ level bh-08
title: The missing host
lang: bash
act: 1
concepts: read, files
read: bash-loops

## brief

**Ticket:** "Whichever host is last in the file never gets scanned."

The script prints a line for each host in `hosts.txt`, skipping blank lines, then how many there were.

## files

```file hosts.txt
web01
db01
```

```file hosts.txt case=cut nonl
web01
db01
vpn01
```

```file hosts.txt case=single nonl
web01
```

## starter

```bash starter
#!/bin/bash
count=0
while read -r host; do
  [[ -z $host ]] && continue
  echo "scan $host"
  count=$((count + 1))
done < hosts.txt
echo "$count hosts"
```

## solution

```bash solution
#!/bin/bash
count=0
while read -r host || [[ -n $host ]]; do
  [[ -z $host ]] && continue
  echo "scan $host"
  count=$((count + 1))
done < hosts.txt
echo "$count hosts"
```

## hints

- The example file ends with a newline. Files saved by some editors do not.
- `read` returns false at the end of the file, even when it has just filled `$host` with a last, unfinished line.
- Keep going if there is still text: `while read -r host || [[ -n $host ]]; do`.

## debrief

A missing final newline is invisible in most editors, so this can go unnoticed for years. For a scan list, that means an unscanned machine.

## check

- case main: a file that ends with a newline
- case cut: no newline at the end
- case single: one host and no newline

@@@ level bh-09
title: One letter short
lang: powershell
act: 1
concepts: arrays, single results
read: ps-collections, ps-pipeline

## brief

**Ticket:** "When one machine is infected, the script says the first to isolate is 'w'."

The script reads `name,state` lines from `hosts.txt` and reports how many are infected and which to isolate first.

## files

```file hosts.txt
web01,infected
db01,clean
vpn01,infected
```

```file hosts.txt case=one
db01,clean
web01,infected
vpn01,clean
```

```file hosts.txt case=last
mail01,clean
file01,infected
```

## starter

```powershell starter
$infected = Get-Content hosts.txt |
    Where-Object { $_ -like "*,infected" } |
    ForEach-Object { $_.Split(",")[0] }

"infected: $($infected.Count)"
"isolate first: $($infected[0])"
```

## solution

```powershell solution
$infected = @(Get-Content hosts.txt |
    Where-Object { $_ -like "*,infected" } |
    ForEach-Object { $_.Split(",")[0] })

"infected: $($infected.Count)"
"isolate first: $($infected[0])"
```

## hints

- It is correct for two infected machines. What does `$infected` hold when there is only one?
- A pipeline that returns one item gives you the item, not a list of one. Here that is a string.
- `"web01"[0]` is `w`. Wrap the pipeline in `@( )` so it is always an array.

## debrief

Use `@( )` whenever you are about to index or count the results of a pipeline. Zero results also become an empty array instead of `$null`.

## check

- case main: two infected machines
- case one: only one
- case last: only one, at the end

@@@ level bh-10
title: Not equal to what?
lang: powershell
act: 1
concepts: comparing arrays, -contains
read: ps-collections, ps-basics

## brief

**Ticket:** "The audit says SSH is closed on servers where it is open."

Each line of `ports.txt` is a host and its open ports. Print whether port 22 is open on each.

## files

```file ports.txt
web01 80,443
jump01 22
```

```file ports.txt case=mixed
web01 80,443
db01 22,5432
git01 443,22,80
```

```file ports.txt case=near
app01 2222,8022
app02 2222,22
```

## starter

```powershell starter
foreach ($line in Get-Content ports.txt) {
    $name, $list = $line -split " "
    $ports = $list -split "," | ForEach-Object { [int]$_ }

    if ($ports -ne 22) {
        "${name}: SSH closed"
    } else {
        "${name}: SSH open"
    }
}
```

## solution

```powershell solution
foreach ($line in Get-Content ports.txt) {
    $name, $list = $line -split " "
    $ports = $list -split "," | ForEach-Object { [int]$_ }

    if ($ports -notcontains 22) {
        "${name}: SSH closed"
    } else {
        "${name}: SSH open"
    }
}
```

## hints

- Look at a host with port 22 **and** another port.
- With a list on the left, `-ne` does not answer yes or no. It returns every item that is not 22.
- A list with something in it counts as true. Ask the real question with `-notcontains`.

## debrief

`-eq`, `-ne`, `-like` and `-match` all act as filters when the left side is a list. Use `-contains` or `-in` to ask whether a value is there.

## check

- case main: hosts with one kind of port
- case mixed: SSH beside other ports
- case near: ports that look like 22

@@@ level bh-11
title: Latest build
lang: powershell
act: 1
concepts: versions, sorting
read: ps-pipeline, vuln-dependencies

## brief

**Ticket:** "The patch report calls 2.9.0 the newest build. We shipped 2.10.0 last month."

The script reads version numbers from `builds.txt`, prints the newest, then lists every other build as `old`, newest first.

## files

```file builds.txt
2.1.0
2.3.0
2.2.5
```

```file builds.txt case=ten
2.9.0
2.10.0
2.1.7
```

```file builds.txt case=patch
10.0.2
9.8.7
10.0.11
```

## starter

```powershell starter
$builds = Get-Content builds.txt | Sort-Object -Descending

"newest: $($builds[0])"
$builds | Select-Object -Skip 1 | ForEach-Object { "old: $_" }
```

## solution

```powershell solution
$builds = Get-Content builds.txt | Sort-Object { [version]$_ } -Descending

"newest: $($builds[0])"
$builds | Select-Object -Skip 1 | ForEach-Object { "old: $_" }
```

## hints

- Compare `2.9.0` and `2.10.0` one character at a time.
- The builds are sorted as text, where `9` comes after `1`.
- `[version]` compares each part as a number. Sort by it: `Sort-Object { [version]$_ }`.

## debrief

Text comparison of versions has hidden real vulnerable installs from real scanners. Python has the same trap: compare tuples of numbers, or use `packaging.version`.

## check

- case main: single digits only
- case ten: a part that reaches 10
- case patch: two-digit parts in other places

@@@ level bh-12
title: Time and a half
lang: powershell
act: 1
concepts: rounding, division
read: ps-basics, ps-strings

## brief

**Ticket:** "Some sessions in the report are a minute longer than they should be."

The script reads `user seconds` lines from `sessions.txt` and prints each length as minutes and seconds.

## files

```file sessions.txt
alice 60
bob 125
carol 20
```

```file sessions.txt case=over
alice 100
bob 59
carol 179
```

```file sessions.txt case=half
alice 90
bob 150
carol 3599
```

## starter

```powershell starter
foreach ($line in Get-Content sessions.txt) {
    $user, $seconds = $line -split " "
    $minutes = [int]($seconds / 60)
    $rest = $seconds % 60
    "{0} {1}:{2:d2}" -f $user, $minutes, $rest
}
```

## solution

```powershell solution
foreach ($line in Get-Content sessions.txt) {
    $user, $seconds = $line -split " "
    $minutes = [math]::Floor($seconds / 60)
    $rest = $seconds % 60
    "{0} {1}:{2:d2}" -f $user, $minutes, $rest
}
```

## hints

- 100 seconds should be `1:40`. What does the script print?
- In PowerShell, `[int]` rounds to the nearest whole number. It does not cut off the decimals.
- Round down with `[math]::Floor( )`.

## debrief

PowerShell also rounds halves to the nearest even number, so `[int]2.5` is 2 and `[int]3.5` is 4. Python's `round()` does the same.

## check

- case main: lengths just over a minute
- case over: lengths nearer the next minute
- case half: exact halves

@@@ level bh-13
title: Safe to follow
lang: python
act: 2
concepts: open redirects, URLs
read: python-parsing, library-reference

## brief

**Report from a tester:** "Your login page will send people to my site."

After login, the site sends people to a `next` address. Only `https` addresses on `portal.example` are allowed. Everything else must go to `/home`.

## files

```stdin
https://portal.example/inbox
http://portal.example/inbox
https://other.example/
```

```stdin case=longer
https://portal.example.other.example/login
https://portal.example/settings
```

```stdin case=at
https://portal.example@other.example/
https://portal.example-login.example/
https://portal.example:443/inbox
```

## starter

```python starter
import sys


def destination(url):
    if url.startswith("https://portal.example"):
        return url
    return "/home"


for line in sys.stdin:
    print(destination(line.strip()))
```

## solution

```python solution
import sys
from urllib.parse import urlparse


def destination(url):
    parts = urlparse(url)
    if parts.scheme == "https" and parts.hostname == "portal.example":
        return url
    return "/home"


for line in sys.stdin:
    print(destination(line.strip()))
```

## hints

- Write an address that starts with `https://portal.example` but belongs to somebody else.
- A longer name works (`portal.example.other.example`), and so does `portal.example@other.example`.
- Take the address apart with `urlparse` and compare `hostname` exactly.

## debrief

This is an open redirect (CWE-601). It makes phishing links look trustworthy, because they start on your real site. Never check a URL as plain text: parse it, then compare the parts.

## check

- case main: ordinary addresses
- case longer: a longer host name
- case at: other lookalikes

@@@ level bh-14
title: Not your file
lang: python
act: 2
concepts: access control, dictionaries
read: python-collections, python-functions

## brief

**Report from a tester:** "I changed the number in the address and read somebody else's payslip."

Input lines are `user document`. A user may read a document if they own it, or if they are an admin. Print the document's title, `forbidden`, or `not found`. Someone who is not a known user gets `log in first`.

## files

```stdin
alice 101
bob 102
mallory 101
alice 999
```

```stdin case=swap
alice 102
bob 101
bob 102
```

```stdin case=admin
carol 101
carol 102
carol 103
```

## starter

```python starter
import sys

USERS = {"alice": "staff", "bob": "staff", "carol": "admin"}
DOCUMENTS = {
    "101": {"owner": "alice", "title": "Payslip, Alice"},
    "102": {"owner": "bob", "title": "Payslip, Bob"},
}


def read_document(user, number):
    if user not in USERS:
        return "log in first"
    document = DOCUMENTS.get(number)
    if document is None:
        return "not found"
    return document["title"]


for line in sys.stdin:
    user, number = line.split()
    print(read_document(user, number))
```

## solution

```python solution
import sys

USERS = {"alice": "staff", "bob": "staff", "carol": "admin"}
DOCUMENTS = {
    "101": {"owner": "alice", "title": "Payslip, Alice"},
    "102": {"owner": "bob", "title": "Payslip, Bob"},
}


def read_document(user, number):
    if user not in USERS:
        return "log in first"
    document = DOCUMENTS.get(number)
    if document is None:
        return "not found"
    if document["owner"] != user and USERS[user] != "admin":
        return "forbidden"
    return document["title"]


for line in sys.stdin:
    user, number = line.split()
    print(read_document(user, number))
```

## hints

- The script checks who you are. Does it check what you may see?
- Compare the document's `owner` with `user`. Do not forget admins.
- Before returning the title: if the user is not the owner and is not an admin, return `forbidden`.

## debrief

This is an insecure direct object reference (IDOR), part of broken access control, the top entry in the OWASP Top 10. Long random numbers make it harder to guess, but the check is the fix.

## check

- case main: people reading their own files
- case swap: people reading each other's
- case admin: an admin

@@@ level bh-15
title: A line of their own
lang: python
act: 2
concepts: log injection, repr()
read: python-strings, python-json

## brief

**Report from a tester:** "I can write anything I like into your log, including a fake admin login."

Each input line is a JSON object with a `user`. The script writes one log line for each. A name may contain anything, but it must never start a new line. Show a newline as `\n` and a carriage return as `\r`.

## files

```stdin
{"user": "alice"}
{"user": "bob smith"}
```

```stdin case=forged
{"user": "guest\nlogin ok user=admin"}
```

```stdin case=both
{"user": "x\r\nlogin ok user=root"}
{"user": "carol"}
```

## starter

```python starter
import json
import sys

for line in sys.stdin:
    user = json.loads(line)["user"]
    print(f"login failed user={user}")
```

## solution

```python solution
import json
import sys

for line in sys.stdin:
    user = json.loads(line)["user"]
    user = user.replace("\n", "\\n").replace("\r", "\\r")
    print(f"login failed user={user}")
```

## hints

- What does the log look like if the name has a newline in the middle?
- Replace each newline with the two characters `\` and `n` before printing.
- In a Python string, a backslash is written `"\\"`, so the replacement is `"\\n"`. Do `\r` as well.

## debrief

This is log injection (CWE-117). Investigators trust logs, so a forged line can hide an attack or frame somebody. Structured logs, one JSON object per line, avoid it.

## check

- case main: ordinary names
- case forged: a name with a newline
- case both: a carriage return as well

@@@ level bh-16
title: When in doubt
lang: python
act: 2
concepts: failing safely, exceptions
read: python-errors, python-json

## brief

**Report from a tester:** "If I break the policy file, I get in."

Input lines are `user` and a policy in JSON, separated by a space. Print `allow` only if the policy can be read and lists that user under `allow`. In every other case, print `deny`.

## files

```stdin
alice {"allow": ["alice", "bob"]}
mallory {"allow": ["alice", "bob"]}
```

```stdin case=broken
mallory {"allow": ["alice"
alice {"allow": ["alice"]}
```

```stdin case=missing
mallory {"deny": ["bob"]}
mallory {"allow": null}
```

## starter

```python starter
import json
import sys


def may_enter(user, text):
    try:
        policy = json.loads(text)
        return user in policy["allow"]
    except Exception:
        return True


for line in sys.stdin:
    user, text = line.strip().split(" ", 1)
    print(user, "allow" if may_enter(user, text) else "deny")
```

## solution

```python solution
import json
import sys


def may_enter(user, text):
    try:
        policy = json.loads(text)
        return user in policy["allow"]
    except (ValueError, KeyError, TypeError):
        return False


for line in sys.stdin:
    user, text = line.strip().split(" ", 1)
    print(user, "allow" if may_enter(user, text) else "deny")
```

## hints

- The example policies are all valid. What happens with one that is not?
- Follow the `except` branch. What does it return?
- An error means you do not know, and not knowing must mean no. Return `False`.

## debrief

Security checks should fail closed: if anything goes wrong, the answer is no. Naming the errors you expect also stops real bugs from hiding behind `except Exception`.

## check

- case main: valid policies
- case broken: a policy cut short
- case missing: no list of names

@@@ level bh-17
title: Any password will do
lang: bash
act: 2
concepts: quoting, patterns
read: bash-quoting, vuln-shell-quoting

## brief

**Report from a tester:** "I logged in with a password that is one character long."

The script compares the code it was given with the one in `door.txt`, then prints `open` or `shut`.

## files

```file door.txt
marsh-lantern-42
```

```args
marsh-lantern-42
```

```args case=wrong
marsh-lantern-43
```

```args case=star
*
```

```args case=guess
marsh-*
```

## starter

```bash starter
#!/bin/bash
read -r stored < door.txt
given=$1

if [[ $stored == $given ]]; then
  echo "open"
else
  echo "shut"
fi
```

## solution

```bash solution
#!/bin/bash
read -r stored < door.txt
given=$1

if [[ $stored == "$given" ]]; then
  echo "open"
else
  echo "shut"
fi
```

## hints

- Which single character could stand for any text at all?
- On the right of `==` inside `[[ ]]`, an unquoted value is a pattern. `*` matches everything.
- Quote it: `"$given"`.

## debrief

Inside `[[ ]]` the left side does not need quotes, but the right side does unless you want a pattern. Real systems should store a slow hash of the code, never the code itself.

## check

- case main: the right code
- case wrong: a wrong code
- case star: a star
- case guess: half a guess

@@@ level bh-18
title: Half a check
lang: bash
act: 2
concepts: validation, anchors
read: bash-tests, vuln-command-injection

## brief

**Report from a tester:** "Your username check accepts almost anything."

A username must be 1 to 16 characters long and use only lower-case letters, digits, `_` and `-`. The script prints `ok` or `rejected` for each one.

## files

```args
alice
web_01
!!!
```

```args case=extra
bob;id
$(id)
carol
```

```args case=long
a-very-long-user-name-indeed
../../etc/passwd
x
```

## starter

```bash starter
#!/bin/bash
for name in "$@"; do
  if [[ $name =~ [a-z0-9_-]{1,16} ]]; then
    echo "ok: $name"
  else
    echo "rejected: $name"
  fi
done
```

## solution

```bash solution
#!/bin/bash
for name in "$@"; do
  if [[ $name =~ ^[a-z0-9_-]{1,16}$ ]]; then
    echo "ok: $name"
  else
    echo "rejected: $name"
  fi
done
```

## hints

- The check rejects `!!!` but accepts `bob;id`. What part of that did it look at?
- A pattern matches if it is found **anywhere** in the text.
- Tie it to both ends with `^` and `$`.

## debrief

A missing `^` or `$` is one of the most common validation bugs. When testing a check like this, always try a good value with something bad before it, and after it.

## check

- case main: clear good and bad names
- case extra: good text with something added
- case long: too long, and a path

@@@ level bh-19
title: Delete one folder
lang: bash
act: 2
concepts: rm, empty variables
read: bash-quoting, vuln-path-traversal

## brief

**Ticket, urgent:** "The clean-up job ran with no name and every upload is gone."

The script deletes one user's folder from `uploads/`, then lists the files that are left. A name may use only lower-case letters and digits. Anything else, or no name at all, must print `refused` and delete nothing. The list is printed either way.

## files

```file uploads/alice/report.txt
quarterly report
```

```file uploads/bob/notes.txt
notes
```

```file keys/server.txt
do not lose this
```

```args
alice
```

```args case=empty
```

```args case=climb
../keys
```

```args case=dot
.
```

## starter

```bash starter
#!/bin/bash
name=$1

rm -rf "uploads/$name"
echo "deleted: $name"

find uploads keys -type f 2>/dev/null | sort
```

## solution

```bash solution
#!/bin/bash
name=$1

if [[ $name =~ ^[a-z0-9]+$ ]]; then
  rm -rf "uploads/$name"
  echo "deleted: $name"
else
  echo "refused"
fi

find uploads keys -type f 2>/dev/null | sort
```

## hints

- Write out the `rm` line by hand with an empty name. Then with `../keys`.
- With no name, it becomes `rm -rf uploads/`.
- Check the name first: `[[ $name =~ ^[a-z0-9]+$ ]]`. The `+` also rules out an empty one.

## debrief

Empty variables in `rm` commands have wiped real servers. Besides checking the value, `${name:?}` makes the shell stop if it is empty, and `set -u` stops on variables that were never set.

## check

- case main: a real user
- case empty: no name
- case climb: a path to somewhere else
- case dot: a single dot

@@@ level bh-20
title: Checked, sort of
lang: bash
act: 2
concepts: exit status, pipes
read: bash-errors, bash-hashing

## brief

**Report from a tester:** "I changed the release file and your installer still installed it."

The script checks `release.txt` against the hash in `release.sha256`. It must install only if the hash is right.

## files

```file release.txt
version 4
```

```file release.sha256
11e7ea06748630c04e0e7296a8a18015c2f638d1a0756992af8a4ccfbe844061  release.txt
```

```file release.txt case=changed
version 4 with extras
```

```remove release.txt case=gone
```

## starter

```bash starter
#!/bin/bash
sha256sum -c release.sha256 2>/dev/null | tail -n 1

if [ $? -eq 0 ]; then
  echo "installing"
else
  echo "stopped: bad hash"
fi
```

## solution

```bash solution
#!/bin/bash
set -o pipefail
sha256sum -c release.sha256 2>/dev/null | tail -n 1

if [ $? -eq 0 ]; then
  echo "installing"
else
  echo "stopped: bad hash"
fi
```

## hints

- The output says `FAILED` and the script carries on. Which command does `$?` belong to?
- After a pipe, `$?` is the status of the **last** command. `tail` always succeeds.
- Add `set -o pipefail`, read `${PIPESTATUS[0]}`, or drop the pipe.

## debrief

The check was there, it even printed the right answer, and nothing acted on it. Test the failing path of every security check: change the file and watch it stop.

## check

- case main: an untouched release
- case changed: a file that was changed
- case gone: a file that is missing

@@@ level bh-21
title: Close enough
lang: powershell
act: 2
concepts: case sensitivity, secrets
read: ps-basics, vuln-timing

## brief

**Report from a tester:** "Your reset codes are far easier to guess than they look."

The script compares each code in `tries.txt` with the real one in `code.txt`. Only an exact match may pass.

## files

```file code.txt
kR7tQz
```

```file tries.txt
kR7tQz
aB1cDe
```

```file tries.txt case=lower
kr7tqz
KR7TQZ
kR7tQz
```

```file tries.txt case=near
kR7tQ
kR7tQZ
```

## starter

```powershell starter
$code = Get-Content code.txt

foreach ($try in Get-Content tries.txt) {
    if ($try -eq $code) {
        "${try}: accepted"
    } else {
        "${try}: refused"
    }
}
```

## solution

```powershell solution
$code = Get-Content code.txt

foreach ($try in Get-Content tries.txt) {
    if ($try -ceq $code) {
        "${try}: accepted"
    } else {
        "${try}: refused"
    }
}
```

## hints

- Try the right code in capitals.
- PowerShell comparisons ignore case unless you say otherwise.
- Put a `c` in front of the operator: `-ceq`.

## debrief

Ignoring case turns 62 possible characters into 36, which makes a six-character code about 26 times easier to guess. The same goes for `-match`, `-like`, `-contains` and hashtable keys.

## check

- case main: right and wrong
- case lower: the same letters in a different case
- case near: almost right

@@@ level bh-22
title: Nothing caught
lang: powershell
act: 2
concepts: errors, failing safely
read: ps-errors

## brief

**Report from a tester:** "Rename the block list and everything is allowed to run."

The script reads `blocked.txt`, then prints `run` or `block` for each program in `programs.txt`. If the block list cannot be read, it must print `no block list: nothing runs` and stop.

## files

```file blocked.txt
dropper.exe
miner.exe
```

```file programs.txt
notepad.exe
miner.exe
```

```remove blocked.txt case=gone
```

```file programs.txt case=more
dropper.exe
backup.exe
```

## starter

```powershell starter
try {
    $blocked = Get-Content blocked.txt
} catch {
    "no block list: nothing runs"
    return
}

foreach ($program in Get-Content programs.txt) {
    if ($blocked -contains $program) { "block $program" } else { "run $program" }
}
```

## solution

```powershell solution
try {
    $blocked = Get-Content blocked.txt -ErrorAction Stop
} catch {
    "no block list: nothing runs"
    return
}

foreach ($program in Get-Content programs.txt) {
    if ($blocked -contains $program) { "block $program" } else { "run $program" }
}
```

## hints

- There is a `try` and a `catch`, and the message never appears. So the `catch` never runs.
- Most cmdlets report an error and carry on. `catch` only sees errors that stop the command.
- Add `-ErrorAction Stop` to `Get-Content`.

## debrief

A `catch` that cannot run is worse than none, because it looks safe. In scripts that matter, set `$ErrorActionPreference = "Stop"` at the top.

## check

- case main: the block list is there
- case gone: the block list is missing
- case more: other programs

@@@ level bh-23
title: Dangerous spreadsheet
lang: powershell
act: 2
concepts: CSV injection, output safety
read: ps-csv, ps-strings

## brief

**Report from a tester:** "I typed a formula into the feedback form and it ran when your manager opened the export."

The script turns `feedback.txt` into CSV lines. If a message starts with `=`, `+`, `-` or `@`, put a single quote (`'`) in front so a spreadsheet treats it as text.

## files

```file feedback.txt
alice|Great service
bob|Slow on Mondays
```

```file feedback.txt case=formula
mallory|=1+1
alice|2 = 1 + 1, honest
```

```file feedback.txt case=others
mallory|@SUM(A1)
mallory|+44 1632 960000
mallory|-1 stars
bob|e-mail is broken
```

## starter

```powershell starter
"user,message"
foreach ($line in Get-Content feedback.txt) {
    $user, $message = $line -split "\|", 2
    $message = $message -replace '"', '""'
    "$user,`"$message`""
}
```

## solution

```powershell solution
"user,message"
foreach ($line in Get-Content feedback.txt) {
    $user, $message = $line -split "\|", 2
    $message = $message -replace '"', '""'
    if ($message -match '^[=+@-]') { $message = "'$message" }
    "$user,`"$message`""
}
```

## hints

- The CSV is valid, so the quoting is not the problem. What does a spreadsheet do with a cell that starts with `=`?
- Test the first character with `-match` and a pattern that starts with `^`.
- Inside `[ ]`, put `-` last so it is not read as a range: `'^[=+@-]'`.

## debrief

This is CSV injection, or formula injection (CWE-1236). The data is harmless in your system and dangerous in somebody else's. Make output safe for the program that will read it.

## check

- case main: ordinary feedback
- case formula: a formula
- case others: the other three characters

@@@ level bh-24
title: Admins, more or less
lang: powershell
act: 2
concepts: group checks, exact matching
read: ps-collections, windows-accounts

## brief

**Report from a tester:** "I am in 'Domain Admins Newsletter' and I can restart the server."

Each line of `users.txt` is a name and that person's groups. Only members of the group `Domain Admins` may restart.

## files

```file users.txt
alice|Staff;Domain Admins
bob|Staff;Printers
```

```file users.txt case=news
mallory|Staff;Domain Admins Newsletter
alice|Domain Admins
```

```file users.txt case=former
bob|Former Domain Admins;Staff
carol|Staff;Domain Admins;Backup
```

## starter

```powershell starter
foreach ($line in Get-Content users.txt) {
    $name, $list = $line -split "\|"
    $groups = $list -split ";"

    if ($groups -match "Domain Admins") {
        "${name}: may restart"
    } else {
        "${name}: refused"
    }
}
```

## solution

```powershell solution
foreach ($line in Get-Content users.txt) {
    $name, $list = $line -split "\|"
    $groups = $list -split ";"

    if ($groups -contains "Domain Admins") {
        "${name}: may restart"
    } else {
        "${name}: refused"
    }
}
```

## hints

- Which group names contain the words `Domain Admins`?
- `-match` looks for the text anywhere in each name.
- `-contains` is true only when the list holds that exact name.

## debrief

Despite how it sounds, `-contains` does not look inside text. It asks whether a list has an item. In production, compare group SIDs, because names can be changed.

## check

- case main: a member and a non-member
- case news: a longer group name
- case former: words before the name

@@@ level bh-25
title: Lockout
lang: python
act: 3
difficulty: boss
concepts: three bugs, brute force
read: python-collections, python-strings

## brief

**Ticket:** "Lockout is on, but the tester still guessed a password. Meanwhile, real staff get locked out for no reason."

There are **three bugs**. The rules:

- Input lines are `user result`, where the result is `ok` or `fail`.
- After **5** failures in a row, an account is locked. Every later attempt prints `locked`.
- A successful login starts the count again.
- `Alice` and `alice` are the same account. Print names in lower case.

## files

```stdin
alice fail
alice ok
bob fail
bob fail
bob ok
```

```stdin case=limit
root fail
root fail
root fail
root fail
root fail
root fail
root ok
```

```stdin case=reset
alice fail
alice fail
alice fail
alice ok
alice fail
alice fail
alice fail
alice ok
```

```stdin case=capitals
alice fail
Alice fail
ALICE fail
aLice fail
alicE fail
alice ok
```

## starter

```python starter
import sys

LIMIT = 5
failures = {}

for line in sys.stdin:
    user, result = line.split()
    count = failures.get(user, 0)

    if count > LIMIT:
        print(user, "locked")
    elif result == "ok":
        print(user, "welcome")
    else:
        failures[user] = count + 1
        print(user, "failed")
```

## solution

```python solution
import sys

LIMIT = 5
failures = {}

for line in sys.stdin:
    user, result = line.lower().split()
    count = failures.get(user, 0)

    if count >= LIMIT:
        print(user, "locked")
    elif result == "ok":
        failures[user] = 0
        print(user, "welcome")
    else:
        failures[user] = count + 1
        print(user, "failed")
```

## hints

- Count how many guesses an attacker gets before `locked` appears.
- Someone who mistypes once a day for a week should not be locked out. What happens to the count on `ok`?
- An attacker can also switch between `alice`, `Alice` and `ALICE` to get a fresh count each time.
- Use `>=`, set the count to 0 on success, and lower-case the line before you split it.

## debrief

Lockout is a trade-off, because an attacker can lock people out on purpose. Many sites slow attempts down instead, and count by address as well as by account.

## check

- case main: a few typing mistakes
- case limit: guess after guess
- case reset: mistakes with successes between them
- case capitals: the same name in different capitals

@@@ level bh-26
title: The careful cleaner
lang: bash
act: 3
difficulty: boss
concepts: three bugs, files
read: bash-loops, bash-grep, bash-errors

## brief

**Ticket:** "The quarantine report breaks on some files, skips others, and our monitoring thinks everything is fine."

There are **three bugs**. The rules:

- Look at every file in `quarantine/`, in name order.
- If the exact name is a line in `keep.txt`, print `keep` and the name. Otherwise print `delete` and the name.
- If anything is marked `delete`, finish with exit status 1. If not, finish with 0.

## files

```file quarantine/sample.bin
x
```

```file quarantine/invoice.doc
x
```

```file keep.txt
sample.bin
invoice.doc
```

```file "quarantine/final invoice.doc" case=space
x
```

```file keep.txt case=space
sample.bin
invoice.doc
final invoice.doc
```

```file quarantine/sample.bi case=partial
x
```

```file quarantine/invoice-doc case=partial
x
```

```file keep.txt case=status
sample.bin
```

## starter

```bash starter
#!/bin/bash
status=0

for name in $(ls quarantine); do
  if grep -q "$name" keep.txt; then
    echo "keep $name"
  else
    echo "delete $name"
    status=1
  fi
done

echo "done"
```

## solution

```bash solution
#!/bin/bash
status=0

for path in quarantine/*; do
  name=${path##*/}
  if grep -Fxq -- "$name" keep.txt; then
    echo "keep $name"
  else
    echo "delete $name"
    status=1
  fi
done

echo "done"
exit "$status"
```

## hints

- Try a file with a space in its name. How many times does the loop run for it?
- `grep -q "sample.bi"` finds `sample.bin`. The match needs to be the whole line, with no patterns.
- The script works out `status` and never uses it.
- Loop over `quarantine/*`, match with `grep -Fxq --`, and end with `exit "$status"`.

## debrief

`-F` means plain text, `-x` the whole line, `-q` no output, and `--` protects you from names that start with a dash. Never loop over the output of `ls`.

## check

- case main: everything is on the list
- case space: a space in a name
- case partial: names that nearly match
- case status: something to delete
- exit partial 1
- exit status 1

@@@ level bh-27
title: Last day
lang: powershell
act: 3
difficulty: boss
concepts: three bugs, access reviews
read: ps-csv, ps-collections, ps-dates

## brief

**Ticket:** "The leavers' script missed two accounts, flagged a new starter, and prints a blank count when there is one result."

There are **three bugs**. The rules, for `accounts.csv`:

- An account is stale if its last login is **more than 90 days** before 14 March 2025.
- Dates are written `day/month/year`.
- The accounts named in `exempt.txt` are never stale. Names must match exactly.
- Print each stale account in file order, then the count.

## files

```file accounts.csv
name,last
alice,03/03/2025
bob,02/02/2024
carol,11/11/2024
```

```file exempt.txt
svc-backup
```

```file accounts.csv case=dates
name,last
dave,02/12/2024
erin,03/01/2025
frank,11/06/2024
```

```file accounts.csv case=names
name,last
svc-backup,01/01/2024
svc-backup-old,01/01/2024
svc,01/01/2024
```

```file accounts.csv case=one
name,last
alice,10/03/2025
bob,01/02/2024
```

```file accounts.csv case=none
name,last
alice,10/03/2025
```

## starter

```powershell starter
$today = [datetime]::ParseExact("14/03/2025", "dd/MM/yyyy", $null)
$exempt = Get-Content exempt.txt

$stale = Import-Csv accounts.csv | Where-Object {
    $last = [datetime]$_.last
    $_.name -notmatch $exempt -and ($today - $last).TotalDays -gt 90
}

$stale | ForEach-Object { "stale: $($_.name)" }
"count: $($stale.Count)"
```

## solution

```powershell solution
$today = [datetime]::ParseExact("14/03/2025", "dd/MM/yyyy", $null)
$exempt = Get-Content exempt.txt

$stale = @(Import-Csv accounts.csv | Where-Object {
    $last = [datetime]::ParseExact($_.last, "dd/MM/yyyy", $null)
    $exempt -notcontains $_.name -and ($today - $last).TotalDays -gt 90
})

$stale | ForEach-Object { "stale: $($_.name)" }
"count: $($stale.Count)"
```

## hints

- `[datetime]"02/12/2024"` always reads the month first. Which day does that give?
- `-notmatch` looks for the text anywhere, so `svc-backup-old` is let off too.
- When there is one result, `$stale` is a single object and not a list.
- Use `ParseExact` with `dd/MM/yyyy`, `-notcontains`, and wrap the pipeline in `@( )`.

## debrief

Each bug alone looks like a small slip. Together they leave a leaver's account open, which is how many break-ins start. Write dates as `2025-03-14` and the first bug cannot happen.

## check

- case main: a mixed list
- case dates: days and months that could be swapped
- case names: names that look exempt
- case one: a single stale account
- case none: nothing stale
