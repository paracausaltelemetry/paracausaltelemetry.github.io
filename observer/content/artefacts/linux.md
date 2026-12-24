# Linux

reviewed: 2026-12-23

## etc-shadow
also: shadow file, unshadow, Linux password hashes
attack: T1003.008
events: ref-linux-auditd-and-linux-auditing
links: attack-brute-force-and-password-guessing, attack-pam-backdoors-and-credential-interception, attack-container-escape, service-ssh
source: Linux manual, shadow | https://man7.org/linux/man-pages/man5/shadow.5.html
source: libxcrypt, how each scramble is written | https://github.com/besser82/libxcrypt/blob/develop/doc/crypt.5
source: Openwall, where yescrypt is the default | https://www.openwall.com/yescrypt/
source: Linux manual, audit rules | https://man7.org/linux/man-pages/man7/audit.rules.7.html
source: Falco, its rules | https://github.com/falcosecurity/rules/blob/main/rules/falco_rules.yaml
source: MITRE ATT&CK, /etc/passwd and /etc/shadow | https://attack.mitre.org/techniques/T1003/008/

This file holds the scrambled password of every account on a Linux computer, one line for each. Only root can read it.

A thief who copies it can guess the passwords on a computer of their own, as fast as they like, and you will not see a single failed sign-in. One weak password that is used in two places then opens both.

### Inside
title: One line of the file, for one person. The long parts are cut short here.
{1:j.smith}:{2:$y$}{3:j9T$}{4:vN3kQe8r...$}{5:Zp4mUd7sKc2H...}:{6:20514}:{7:0:99999:7}{8::::}

1. The account
The name used to sign in. Many lines belong to programs, not people. They have * or ! where the password should be, which means that no password will ever work.

2. How it was scrambled
$y$ is yescrypt, which is slow to guess on purpose. It is the usual choice since Debian 11, Ubuntu 22.04 and Fedora 35. $6$ is older and quicker to guess, and $1$ is so old that you should change the password today.

3. How much work each guess takes
The settings for the scramble. A higher number makes a guess slower and use more memory, for you and for a thief.

4. The salt
Random letters that are mixed in with the password. Because of them, two people with the same password get different results, and nobody can work out the answers in advance.

5. The scrambled password
It cannot be turned back. A thief scrambles one guess after another in the same way, until a result matches. Short and common passwords go first.

6. When it was last changed
Counted in days since 1 January 1970, so 20514 is 2 March 2026. If nobody remembers changing it that day, find out who did.

7. How long it lasts
It may be changed again after 0 days, runs out after 99999 (about 270 years, so never), and gives 7 days of warning.

8. Mostly left empty
Days of grace after it runs out, the date the account itself ends, and one place that is kept for the future.

### Opened
log: Audit log, a watched file | on the server
name = /etc/shadow
exe = /usr/bin/sudo ~ /usr/bin/cp ! Programs that check passwords read the file. They have no reason to copy it.
auid = j.smith ~ unset ! Nobody had signed in. A service that was broken into looks like this.
key = shadow
then: Linux does not record this by itself. The rule is under "Where to look".

### Check
- Find out who became root, and how, just before the file was read. That is the real break-in.
- Look for copies in /tmp, in home folders and in old backups. A copy may be readable by everybody.
- Change the password of every account that has one here, and wherever else it was used.

### Normal
sudo, login, sshd, cron and passwd read the file all day long, because checking a password means looking here. Backup programs read it once a night.

### Stop
- Turn off password sign-in for SSH, so that a guessed password is not enough by itself.
- Encrypt your backups, and count this file as a password whenever you copy a disk or a container.
- Use long passwords. After moving to a system that uses yescrypt, set again any that still begin with $1$ or $6$, as the old ones are not converted.

### Find
The file | /etc/shadow | Linux | path | It should belong to root, and ordinary accounts should not be able to read it.
The copy beside it | /etc/shadow- | Linux | path | The version before the last change, with the old passwords in it.
Record every read | auditctl -a always,exit -F arch=b64 -F path=/etc/shadow -F perm=r -F key=shadow | Linux | command | Then look with ausearch -k shadow. Add the same line to /etc/audit/rules.d to keep it.
Which accounts have a password? | sudo passwd -S -a | Linux | command | P has a password, L is locked, and NP has none at all, which needs fixing now.
