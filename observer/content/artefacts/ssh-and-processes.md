# SSH and running programs

reviewed: 2026-12-24

## ssh-private-keys
also: id_rsa, id_ed25519, authorized_keys, passphrase, ssh-keygen, host key
attack: T1552.004, T1021.004
events: ref-linux-auditd-and-linux-auditing, ref-linux-journalctl-and-linux-logging
links: attack-ssh-abuse, attack-ssh-authorized-keys-persistence, service-ssh, artefact-ssh-agent-sockets-and-forwarded-identities
source: OpenSSH, how a private key is written | https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.key
source: Linux manual, ssh-keygen | https://man7.org/linux/man-pages/man1/ssh-keygen.1.html
source: Linux manual, ssh_config | https://man7.org/linux/man-pages/man5/ssh_config.5.html
source: MITRE ATT&CK, Private Keys | https://attack.mitre.org/techniques/T1552/004/

An SSH key comes in two halves. The public one is put on servers, like a lock. The private one stays with you, and opens every server that has the lock.

It is a small text file. If it has no passphrase, a copy works at once, from anywhere, and the server sees nothing unusual. The files beside it often list where else it fits.

### Inside
title: A private key, and the line about it in the file next door. The key is cut short.
{1:-----BEGIN OPENSSH PRIVATE KEY-----}
{2:b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ}AAAA...
-----END OPENSSH PRIVATE KEY-----
And in ~/.ssh/config:
Host shop
  HostName {3:10.0.9.7}
  User {4:deploy}
  IdentityFile ~/.ssh/id_ed25519

1. The first line
Search a disk for this line and you find every key on it. Thieves do just that.

2. Is there a passphrase?
This is only text, written another way. Undo it, and it says "openssh-key-v1", then "none" twice: no passphrase. With one, you would read "aes256-ctr" and "bcrypt".

3. Where it fits
The server's address, as a gift to whoever took the key.

4. As whom
The account to sign in with. Together with the key, nothing is missing.

### Opened
log: Audit log, a watched file | on the computer
name = /home/a.khan/.ssh/id_ed25519
exe = /usr/bin/ssh ~ /usr/bin/tar ! ssh reads the key in order to use it. An archive program takes it away.
auid = a.khan ~ unset
key = sshkeys
then: On the servers, the journal shows the key's fingerprint at each sign-in. Look for it with an address that is new.

### Check
- Work out the fingerprint of the stolen key, and search for it in the sign-in records of all servers.
- Remove the public half from every server. Changing the passphrase does nothing about a copy.
- Look in ~/.ssh/config, known_hosts and the shell history for the places where the thief will go next.

### Normal
A handful of keys for each person, and a few without a passphrase that belong to programs, such as backups.

### Stop
- Put a passphrase on every key that belongs to a person, or keep it on a security key that has to be touched.
- Limit keys of programs, with "from=" and "command=" on the server's side.
- Use certificates that last for hours, if you have many servers.

### Find
Yours | ~/.ssh/id_* | Linux | path | On Windows, %USERPROFILE%\.ssh\. Files ending in .pub are the harmless half.
The server's own | /etc/ssh/ssh_host_*_key | Linux | path | With these, somebody can pretend to be the server.
Fingerprint | ssh-keygen -lf ~/.ssh/id_ed25519.pub | Any | command | Compare it with what the server's journal says.
Does it have a passphrase? | ssh-keygen -y -P "" -f ~/.ssh/id_ed25519 | Any | command | If it prints a key, there is none.

## ssh-agent-sockets-and-forwarded-identities
also: SSH_AUTH_SOCK, SSH agent forwarding, agent socket, ssh-add, ForwardAgent
attack: T1563.001, T1021.004
events: ref-linux-auditd-and-linux-auditing, ref-linux-journalctl-and-linux-logging
links: attack-ssh-abuse, artefact-ssh-private-keys, service-ssh
source: Linux manual, ssh-agent | https://man7.org/linux/man-pages/man1/ssh-agent.1.html
source: Linux manual, ssh | https://man7.org/linux/man-pages/man1/ssh.1.html
source: Linux manual, ssh_config | https://man7.org/linux/man-pages/man5/ssh_config.5.html
source: MITRE ATT&CK, SSH Hijacking | https://attack.mitre.org/techniques/T1563/001/

The agent is a small program that holds your keys in memory once you have typed the passphrase, so that you need not type it again. Other programs ask it to sign for them, through a special file.

You can let that reach through to a server that you sign in to. It is handy, and it means that anybody who is root on that server can ask your agent too, and go wherever your keys go, while you are connected.

### Inside
title: What is left on a server while somebody is signed in with forwarding on.
{1:SSH_AUTH_SOCK=/tmp/ssh-Xk3v9Qd1Lm/agent.48213}
$ ssh-add -l
{2:256 SHA256:q7Zt...x0E} {3:a.khan@laptop} (ED25519)
{2:3072 SHA256:mV3u...8Zc} {4:deploy} (RSA)

1. Where to ask
The path to the special file. The owner can use it, and so can root. Newer versions may put it below your home folder.

2. Which keys are ready
Only the fingerprint is shown. The key itself never leaves the laptop, but it can be used from here.

3. Whose key
The comment that was given when it was made.

4. A second one
This key opens the production servers. Its owner only wanted to copy one file.

### Opened
log: Audit log, programs started | on the server in the middle
exe = /usr/bin/ssh
proctitle = ssh git@git.corp.example ~ ssh deploy@10.0.9.7
uid = a.khan ~ root ! Root has borrowed somebody else's agent.
auid = a.khan ~ webadmin ! This is who really signed in.
then: On the next server it looks like a normal sign-in with a.khan's key, from this server's address.

### Check
- On the next server, look for sign-ins with that person's key from a server, at a time when they say they were idle.
- Find out who had root on the machine in the middle.
- Look for the setting ForwardAgent yes in everybody's files, for "Host *" above all.

### Normal
Developers use it to fetch code from a server. The file appears at sign-in and is gone when they leave.

### Stop
- Use ProxyJump to pass through a server. Your keys then stay out of its reach.
- Load keys with a time limit, or so that each use has to be confirmed (ssh-add -t and -c).
- Turn off AllowAgentForwarding on servers that many people use.

### Find
Is there one? | echo $SSH_AUTH_SOCK | Linux | command | Empty means that no agent is in reach.
Which keys does it hold? | ssh-add -l | Any | command | Remove them all with ssh-add -D.
Whose are open on this server? | sudo find /tmp /home -type s -name 'agent.*' 2>/dev/null | Linux | command | One file for each person with forwarding on.
On Windows | \\.\pipe\openssh-ssh-agent | Windows | path | A named pipe does the same job.

## process-memory-and-proc-environment-data
also: /proc/pid/environ, /proc/pid/mem, core dump, gcore, ptrace
attack: T1003.007, T1552.001, T1005
events: ref-linux-auditd-and-linux-auditing
links: attack-container-escape, attack-ci-cd-secret-leakage, artefact-environment-files-and-application-configuration-secrets, artefact-lsass-memory
source: Linux manual, environ | https://man7.org/linux/man-pages/man5/proc_pid_environ.5.html
source: Linux manual, mem | https://man7.org/linux/man-pages/man5/proc_pid_mem.5.html
source: Linux kernel, Yama | https://docs.kernel.org/admin-guide/LSM/Yama.html
source: MITRE ATT&CK, Proc Filesystem | https://attack.mitre.org/techniques/T1003/007/

On Linux every running program has a folder below /proc. In it you can read how the program was started, which settings it was given and, if you have the right, all of its memory.

Passwords are often given to programs as settings, since that keeps them out of files. They do not disappear, though. Anybody who runs as the same user can read them back.

### Inside
title: The settings that a web shop was started with. In the real file, one runs into the next.
$ tr '\0' '\n' < /proc/{1:4127}/environ
{2:PATH=/usr/local/bin:/usr/bin}
{3:DATABASE_URL=postgres://shopapp:Winter-Boat-41@10.0.8.9/shop}
{4:STRIPE_API_KEY=sk_live_...}
{5:NODE_ENV=production}

1. Which program
Its number. The word "self" in its place means the program that is asking, which is why a website that can be made to open files is asked for /proc/self/environ.

2. Harmless
Most of the lines are.

3. A whole address, with the password in it
Between the colon and the @ sign.

4. A key for another company's service
It works from anywhere on the internet.

5. What kind of system this is
"production" tells a thief that the rest is worth having.

### Opened
log: Audit log, a watched file | on the server
name = /proc/4127/environ
exe = /usr/bin/ps ~ /usr/bin/cat ! ps does this when you ask it for settings. cat is a person, or a script.
auid = a.khan ~ unset
uid = root ~ www-data
then: A rule for all of /proc would drown you. Falco has a ready one that is quieter.

### Check
- In web logs, search for "proc/self" and "proc%2Fself".
- List what the program was given, and change each secret in it.
- Look for new files called core or core.<number>, and for gdb and gcore in the record of programs started.

### Normal
Monitoring tools read parts of /proc all the time. They hardly ever open "environ", and never "mem".

### Stop
- Give secrets as a file that only the program can read, or fetch them from a vault when it starts.
- Run each service as a user of its own, so that one cannot look at another.
- Set kernel.yama.ptrace_scope to 1 or more, which stops a program from reading the memory of its neighbours.

### Find
Settings | /proc/<pid>/environ | Linux | path | As they were when it started. Later changes do not show.
Memory | /proc/<pid>/mem, with a map in /proc/<pid>/maps | Linux | path | Only for those who could also debug the program.
How strict is it? | sysctl kernel.yama.ptrace_scope | Linux | command | 0 is open, 1 is limited, 2 is administrators only, and 3 is nobody.
Saved crashes | coredumpctl list | Linux | command | Each one is a copy of a program's memory.
