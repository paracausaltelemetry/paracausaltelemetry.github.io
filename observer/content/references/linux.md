# Linux

reviewed: 2026-12-27

## linux-auditd-and-linux-auditing
also: Linux audit log, audit.log, SYSCALL record, EXECVE record, auid
tools: auditd, ausearch, aureport, auditctl
links: ref-linux-journalctl-and-linux-logging, attack-sudo-abuse, attack-cron-and-systemd-timer-persistence, attack-ssh-authorized-keys-persistence, attack-pam-backdoors-and-credential-interception, attack-log-clearing-and-defence-impairment
source: Linux manual, auditd | https://man7.org/linux/man-pages/man8/auditd.8.html
source: Linux manual, ausearch | https://man7.org/linux/man-pages/man8/ausearch.8.html
source: Linux manual, aureport | https://man7.org/linux/man-pages/man8/aureport.8.html
source: Linux manual, auditctl | https://man7.org/linux/man-pages/man8/auditctl.8.html
source: Linux manual, augenrules | https://man7.org/linux/man-pages/man8/augenrules.8.html
source: Linux audit, what each field means | https://github.com/linux-audit/audit-documentation/blob/main/specs/fields/field-dictionary.csv
source: Linux audit, what each kind of record means | https://github.com/linux-audit/audit-documentation/blob/main/specs/messages/message-dictionary.csv

auditd writes down what programs do on a Linux computer: which file was opened, what was run, and by whom. The kernel does the reporting, so it does not depend on a program telling the truth about itself.

Its most useful part is one number, auid. It is set when somebody signs in, and it stays the same when they become root. But auditd only records what its rules ask for, and a computer with no rules says very little.

### Inside
title: One program start, in /var/log/audit/audit.log. Some fields are left out.
{1:type=SYSCALL} msg=audit({2:1795144447.412:8841}): arch=c000003e syscall=59 {3:success=yes} ppid=2207 pid=2291 {4:auid=1004 uid=0} tty=pts1 comm="bash" {5:exe="/usr/bin/bash"} {6:key="rootcmd"}
{1:type=EXECVE} msg=audit({2:1795144447.412:8841}): argc=2 {7:a0="bash" a1="-i"}

1. The kind of line
One event takes several lines. SYSCALL says who did it and with what. EXECVE says what was typed. PATH, when there is one, says which file.

2. When, and which event
Seconds since 1970, then a number. Lines with the same number belong together.

3. Whether it worked
A row of "no" from one person is somebody trying things that they may not do.

4. Who
auid is the person who signed in, and uid is who they are now. Here account 1004 is running something as root.

5. Which program
The full path of the file. comm is only its short name.

6. Which rule
The label of the rule that asked for this record. You can search by it.

7. What was typed
One word at a time. Some values are written as a long number, which "ausearch -i" turns back into text.

### Which
Which command to use
ausearch | Finds events, by person, by label or by time.
aureport | Counts them: sign-ins, programs, files, failures.
auditctl | Shows the rules in use, and whether auditing is on.
augenrules | Joins the files in rules.d into the one that is loaded.

### Check
- Run "auditctl -s" first. If "enabled" is 0, or "auditctl -l" shows no rules, there is nothing here to find.
- Search by auid. A search for root finds everybody who used sudo, and every service as well.
- Look for DAEMON_END and CONFIG_CHANGE. They mean that somebody stopped auditd or changed its settings.

### Commands
```bash Everything account 1004 did today, in words
sudo ausearch -ts today -ul 1004 -i
```
```bash Every record with one rule's label
sudo ausearch -k rootcmd -i
```
```bash Programs run today, counted
sudo aureport -x --summary -ts today
```

### Normal
A busy server writes thousands of lines a day, mostly about its own services. Their auid is 4294967295, or "unset", which means that nobody signed in to start them.

### Stop
- Send the records to another computer as they are written. Whoever becomes root here can delete the ones on this one.
- End the rules with "-e 2". They then cannot be changed until the computer restarts, and any attempt is recorded.

### Find
The log | /var/log/audit/audit.log | Linux | path | Only root can read it.
Your rules | /etc/audit/rules.d/ | Linux | path | Each file has to end in .rules.
The rules in use | sudo auditctl -l | Linux | command | Compare them with the files. They should say the same.

## linux-journalctl-and-linux-logging
also: systemd journal, journald, syslog on Linux, Linux logs
tools: journalctl, journald
links: ref-linux-auditd-and-linux-auditing, service-ssh, service-syslog, attack-ssh-abuse, attack-log-clearing-and-defence-impairment
source: Linux manual, journalctl | https://man7.org/linux/man-pages/man1/journalctl.1.html
source: Linux manual, what each journal field means | https://man7.org/linux/man-pages/man7/systemd.journal-fields.7.html
source: Linux manual, journald's settings | https://man7.org/linux/man-pages/man5/journald.conf.5.html
source: OpenSSH, what changed in version 9.8 | https://www.openssh.com/txt/release-9.8

On most Linux computers one service collects the messages of all the others: SSH, sudo, cron, the kernel itself. That collection is the journal, and journalctl is how you read it.

A program can say whatever it likes in a message, even that it is something else. The fields that start with an underscore are added by the journal, and no program can change them.

### Inside
title: One message with its fields, from "journalctl -o verbose". Some are left out.
{1:Fri 2026-11-20 03:14:07.412906 UTC}
    {2:MESSAGE=Accepted publickey for backup from 203.0.113.52 port 50122 ssh2}
    {3:SYSLOG_IDENTIFIER=sshd}
    {4:_EXE=/usr/sbin/sshd}
    {4:_SYSTEMD_UNIT=ssh.service}
    {5:_UID=0}
    {6:_TRANSPORT=syslog}
    {7:_BOOT_ID=5f0c1c9f6c0e4b7c9a3d2e1f0a9b8c7d}

1. When
In the computer's own time zone. Add "--utc" before you compare two computers.

2. The message
What the program chose to say. This one is a sign-in to the backup account with a key, and it gives the address.

3. The name it gave
There is no underscore here, so this is a claim. Any program may call itself sshd.

4. What really sent it
The journal looked this up for itself. If it does not match the name, do not believe the message.

5. The sender's account
0 is root, which is right for SSH.

6. How it arrived
Through syslog, through the journal's own door, from the kernel, or from what a service printed.

7. Which start-up
A new number each time the computer starts, so you can see what happened before a restart.

### Check
- See how far back it goes. A journal that begins this morning may have been cleared, or may only be kept in memory.
- Read the sign-ins around the time you care about, then what sudo wrote straight after them.
- When a message matters, look at its _EXE and _UID and not only at its words.

### Commands
```bash How far back the journal goes
journalctl --list-boots
```
```bash SSH messages in one hour
sudo journalctl -t sshd -t sshd-session --since "2026-11-20 03:00" --until "2026-11-20 04:00" --utc
```
```bash The same messages with every field
sudo journalctl -t sshd -t sshd-session --since "2026-11-20 03:00" --until "2026-11-20 04:00" -o verbose
```
```bash What sudo wrote today
sudo journalctl -t sudo --since today
```

### Mistakes
- Searching for sshd alone. Since version 9.8, OpenSSH writes many of its messages as sshd-session.
- Reading it as an ordinary user. You may only be shown your own messages.
- Thinking that old entries are kept for good. The oldest files are deleted when the journal reaches its size limit.
- Looking only here. Some programs, such as web servers, keep their own files in /var/log.

### Stop
- Set "Storage=persistent", so that the journal is on the disk and survives a restart.
- Pass a copy to another computer, where an attacker who has this one cannot reach it.

### Find
On the disk | /var/log/journal/ | Linux | path | If this folder is missing, the journal may be in memory only.
In memory | /run/log/journal/ | Linux | path | Gone after a restart.
Its settings | /etc/systemd/journald.conf | Linux | path | How big it may grow, and where it is kept.

## linux-linux-network-utilities-ip-ss-and-netstat
also: Linux open ports, listening ports on Linux, network connections on Linux
tools: ss, ip command
attack: T1049, T1016
links: ref-linux-linux-process-utilities-ps-top-and-lsof, ref-network-telemetry-zeek, attack-c2-beaconing, attack-web-shell, attack-port-scanning-and-service-discovery
source: Linux manual, ss | https://man7.org/linux/man-pages/man8/ss.8.html
source: Linux manual, ip address | https://man7.org/linux/man-pages/man8/ip-address.8.html
source: Linux manual, ip neighbour | https://man7.org/linux/man-pages/man8/ip-neighbour.8.html
source: Linux manual, netstat | https://man7.org/linux/man-pages/man8/netstat.8.html

These commands show who a Linux computer is talking to at this moment, and which of its programs are waiting for somebody to call. ss does most of the work. netstat is the old one, and its own manual now sends you to ss.

An attacker's program nearly always needs the network. When you suspect a computer, this is the quickest way to see a connection that should not be there, and the program that owns it.

### Inside
title: Part of the output of "sudo ss -tunap".
columns: yes
{1:tcp  LISTEN}  {2:0.0.0.0:22}           0.0.0.0:*          users:(("sshd",pid=812,fd=3))
tcp  LISTEN  {3:127.0.0.1:5432}       0.0.0.0:*          users:(("postgres",pid=1033,fd=5))
tcp  LISTEN  0.0.0.0:443          0.0.0.0:*          users:(("nginx",pid=901,fd=6))
{4:tcp  ESTAB}   198.51.100.20:48812  {5:203.0.113.52:8443}  {6:users:(("nginx",pid=2304,fd=4))}

1. Waiting for a call
LISTEN means that a program is ready to answer on this port.

2. Open to everybody
0.0.0.0 means every address the computer has, so other computers can reach it, unless a firewall says no.

3. Open to itself only
127.0.0.1 is the computer talking to itself. A database on the same machine often looks like this, and it is the safe way.

4. A call in progress
ESTAB is a connection that is open now. This computer is on the left.

5. The other end
An address and a port. Ask whether this computer has any reason to talk to it.

6. Which program
Its name, its number, and the number of the open file. This one says nginx, but a web server answers calls and seldom makes them. Look up 2304.

### Which
Which command to use
ss -tulpn | Every port that is waiting for a call, with its program.
ss -tunap | The same, and the open connections too.
ip address | The computer's own addresses.
ip route | Where its traffic goes on the way out.
ip neigh | The computers it has spoken to on its own network.

### Check
- Find every listening port that nobody can explain, starting with those on 0.0.0.0.
- For a strange connection, take the pid to ps and see what started it.
- Compare with what the firewall saw. If it saw traffic that ss does not show, something on this computer may be hiding it.

### Commands
```bash Who is waiting for a call
sudo ss -tulpn
```
```bash Open connections only
sudo ss -tnp state established
```
```bash Addresses, routes and neighbours
ip -br address
ip route
ip neigh
```

### Mistakes
- Leaving out sudo. ss then cannot name the programs of other accounts.
- Looking once. A program that calls home for a second every ten minutes is nearly always missed.
- Leaving out -n. Port 8443 may then be shown as a service name, which only says what the port is usually for.

## linux-linux-process-utilities-ps-top-and-lsof
also: Linux processes, running programs on Linux, deleted executable, kworker
tools: ps, top, lsof
attack: T1057, T1036.005
links: ref-linux-linux-network-utilities-ip-ss-and-netstat, artefact-process-memory-and-proc-environment-data, attack-web-shell, attack-cryptojacking, attack-cron-and-systemd-timer-persistence
source: Linux manual, ps | https://man7.org/linux/man-pages/man1/ps.1.html
source: Linux manual, top | https://man7.org/linux/man-pages/man1/top.1.html
source: Linux manual, lsof | https://man7.org/linux/man-pages/man8/lsof.8.html
source: Linux manual, /proc and a program's file | https://man7.org/linux/man-pages/man5/proc_pid_exe.5.html
source: Linux kernel, what a kworker is | https://docs.kernel.org/core-api/workqueue.html

ps lists every program that is running, and top shows the busiest ones as they change. lsof goes further: it lists the files and connections that a program has open.

What matters is who started what. A web server that has started a shell, or a program whose file has been deleted, tells you more than any name does.

### Inside
title: Part of the output of "ps -eo user,pid,ppid,lstart,cmd --forest".
columns: yes
{1:USER}      {2:PID}   {3:PPID}  {4:STARTED}                   CMD
root      901   1     Mon Nov 16 06:02:11 2026  nginx: master process /usr/sbin/nginx
www-data  903   901   Mon Nov 16 06:02:11 2026   \_ nginx: worker process
www-data  2291  903   {4:Fri Nov 20 03:16:40 2026}       {5:\_ sh -c id; uname -a}
www-data  2304  1     Fri Nov 20 03:17:02 2026  {6:[kworker/0:2]}

1. Whose it is
The account the program runs as. www-data is the web server's own.

2. Its number
Numbers are used again later, so write down the start time as well.

3. Its parent
The number of the program that started it. 1 is the first program of all, and it adopts those whose parent has gone.

4. When it started
The web server has been up since Monday. The shell came on Friday, in the middle of the night.

5. The odd one out
A web server's worker has started a shell to ask who it is and what computer this is. Serving pages does not need that.

6. A false name
Square brackets are how ps shows the kernel's own workers, and those belong to root. This one belongs to www-data, so somebody chose the name.

### Which
Which command to use
ps | Everything at one moment, and who started it.
top | The busiest programs, live. The place to notice a coin miner.
lsof -p | What one program has open: files, libraries, connections.
lsof +L1 | Files that were deleted while a program still uses them.

### Check
- Follow the parents up from anything strange, until you reach something you know.
- Look at /proc/2304/exe for the real file. "(deleted)" after its name means that the file was removed while the program was running.
- See what it has open with lsof: a connection, a hidden folder, or somebody's keys.

### Commands
```bash Every program, as a tree
ps -eo user,pid,ppid,lstart,cmd --forest
```
```bash The file behind a program
sudo ls -l /proc/2304/exe
```
```bash What it has open
sudo lsof -nP -p 2304
```
```bash Files deleted but still in use
sudo lsof -nP +L1
```

### Mistakes
- Trusting a name. A program can change what ps shows for it.
- Stopping it straight away. Copy /proc/2304/exe first, because it may be the only copy left.
- Taking one look. ps shows a single moment, and a program that runs for a second will not be in it.

## linux-linux-search-and-text-utilities-grep-find-awk-and-sed
also: search logs on Linux, count failed logins, Linux text tools, files changed recently
tools: grep, find, awk, sed, uniq, zgrep
attack: T1083
links: ref-linux-journalctl-and-linux-logging, artefact-shell-history, attack-brute-force-and-password-guessing, attack-ssh-abuse, attack-web-shell
source: Linux manual, grep | https://man7.org/linux/man-pages/man1/grep.1.html
source: Linux manual, find | https://man7.org/linux/man-pages/man1/find.1.html
source: Linux manual, awk | https://man7.org/linux/man-pages/man1/gawk.1.html
source: Linux manual, sed | https://man7.org/linux/man-pages/man1/sed.1.html
source: Linux manual, uniq | https://man7.org/linux/man-pages/man1/uniq.1.html
source: Linux manual, sort | https://man7.org/linux/man-pages/man1/sort.1.html

Linux keeps most of its logs and settings as plain text. These small programs each do one job on text, and you join them with a pipe, so that each one works on what the last one printed.

With five or six of them you can turn a million lines into a short list with numbers, on any server, with nothing to install.

### Inside
title: Which addresses failed to sign in the most?
{1:sudo grep "Failed password" /var/log/auth.log} \
  | {2:grep -oE "from [0-9.]+"} \
  | {3:sort} \
  | {4:uniq -c} \
  | {5:sort -rn} \
  | {6:head}

1. Keep the lines that matter
grep prints only the lines that hold these words. SSH writes them for each wrong password. On Red Hat and Fedora the file is /var/log/secure.

2. Keep only the address
-o prints the part that matched and drops the rest. The pattern is the word "from", then numbers and dots.

3. Put the same ones together
The next step only compares each line with the one before it.

4. Count them
Each address is now shown once, with a number in front.

5. Biggest first
-n sorts by number and -r turns the order round.

6. The first ten
Most of the time the answer is in the first line or two.

### Which
Which one to use
grep | Finds lines that hold a word or a pattern.
find | Finds files by name, age, owner, size or permission.
awk | Picks out columns, and can compare and add them up.
sed | Prints part of a file, or changes text on its way through.

### Check
- Start with the time. Cut the log down to the hour you care about, and then search it.
- Search for the opposite as well. After counting the failures from an address, look for a success from it.
- Read a few whole lines before you trust a count, to be sure that the pattern matched what you meant.

### Commands
```bash Files changed in a two-hour window
sudo find /etc /usr/local /tmp /var/www -type f -newermt "2026-11-20 03:00" ! -newermt "2026-11-20 05:00" -ls
```
```bash Web requests that ended in a server error
awk '$9 >= 500 {print $1, $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```
```bash Part of a log, between two times
sudo sed -n '/03:14/,/03:20/p' /var/log/auth.log
```
```bash Older logs that have been compressed
sudo zgrep "Accepted" /var/log/auth.log.*.gz
```

### Mistakes
- Using uniq without sort. It only joins lines that are next to each other, so the counts come out too low.
- Using "sed -i" on evidence. It changes the file itself, so work on a copy.
- Forgetting the older files. Last week's log may be in auth.log.1, or compressed in auth.log.2.gz.
