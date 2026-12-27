# Linux

reviewed: 2026-12-27

## sudo-abuse
title: Sudo abuse
on: linux
category: endpoint-and-persistence
attack: T1548.003
also: sudo privilege escalation, Linux privilege escalation, sudoers, NOPASSWD, GTFOBins
links: ref-linux-auditd-and-linux-auditing, ref-linux-journalctl-and-linux-logging, artefact-shell-history, attack-ssh-authorized-keys-persistence, attack-pam-backdoors-and-credential-interception
source: Sudo, how the rules and the log work | https://www.sudo.ws/docs/man/sudoers.man/
source: Sudo, the command itself | https://www.sudo.ws/docs/man/sudo.man/
source: Sudo, the hole fixed in 1.9.17p1 | https://www.sudo.ws/security/advisories/chroot_bug/
source: Linux audit, what each field means | https://github.com/linux-audit/audit-documentation/blob/main/specs/fields/field-dictionary.csv
source: MITRE ATT&CK, Sudo and Sudo Caching | https://attack.mitre.org/techniques/T1548/003/

Root is the Linux account that may do anything. A program called sudo lends its power to other accounts, and a file of rules says who may run what. The attacker looks for a rule that gives away more than it was meant to.

An attacker often starts in a small account that can do very little. One careless rule turns it into root, and root can read every file, switch off the logs and stay for as long as it likes.

### Steps
who: bad = Attacker | is in the backup account | user
who: sudo = sudo | lends out root's power | key
who: srv = Linux server | does what root says | server

bad > sudo: "What may I run?"
One command lists the rules for the account they are in. If any of those rules needs no password, the question needs none either.
log: srv | systemd journal
SYSLOG_IDENTIFIER = sudo
MESSAGE = backup : TTY=pts/1 ; PWD=/home/backup ; USER=root ; COMMAND=list ! "list" means that somebody asked. A backup job already knows what it may run.

sudo > srv: Run the one allowed program
The rule lets this account open one settings file as root. The editor it names can also start other programs, and nothing in the rule forbids that.
log: srv | systemd journal
SYSLOG_IDENTIFIER = sudo
MESSAGE = backup : TTY=pts/1 ; PWD=/home/backup ; USER=root ; COMMAND=/usr/bin/vim /etc/backup.conf ! It looks like ordinary work, and it is allowed.
then: sudo writes down the program it started. What that program starts next is left out, unless "log_subcmds" is turned on.

bad > srv: Start a shell from the editor
The editor belongs to root, so the shell does too. Now they can type anything.
log: srv | Audit log, a program started
exe = /usr/bin/bash
auid = 1004 ! The backup account. This number stays the same whoever they turn into.
uid = 0 ! Root. When it differs from auid, the power was borrowed.
tty = pts1 ! A person is typing. A timetable has no terminal.
key = rootcmd
then: You only get this with an audit rule for programs that run as root.

bad > srv: Give the account everything
They add a small file of rules. From now on any command works, and no password is asked for.
log: srv | Audit log, a watched file
exe = /usr/bin/bash ! An administrator would use visudo, which checks the rules before it saves them.
name = /etc/sudoers.d/90-backup
nametype = CREATE
auid = 1004
key = sudoers
then: Ask for it with the rule "-w /etc/sudoers.d -p wa -k sudoers", and a second one for the main file.

### Check
- Read what sudo wrote about accounts that are not people. "NOT in sudoers" and "command not allowed" mean that somebody is trying doors.
- Look for a shell with a uid of 0 whose auid belongs to a service.
- Go through each account's rules for NOPASSWD, for ALL, and for editors, file viewers and script languages.

### Normal
People who look after servers use sudo all day, and setup tools use it with no password. What stands out is an account that never used it before, or a program that its job does not need.

### Stop
- Name the exact command in every rule, and never an editor or a shell. To let somebody change one file, use sudoedit, which runs the editor as them and not as root.
- Add NOEXEC to a rule. Most programs can then start nothing else.
- Keep sudo up to date. Versions 1.9.14 to 1.9.17 could make anybody root, with no rule at all (CVE-2025-32463).

### Find
The rules | /etc/sudoers and /etc/sudoers.d/ | Linux | path | Read every file in the folder, not only the main one.
What sudo wrote | journalctl -t sudo | Linux | command | Also in /var/log/auth.log on Debian and Ubuntu, or /var/log/secure on Red Hat.
One account's rules | sudo -l -U backup | Linux | command | Run it as root, with the account's name at the end.
