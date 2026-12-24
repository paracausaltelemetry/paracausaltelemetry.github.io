# Files and storage

reviewed: 2026-12-24

## ftp
ports: 20, 21
also: File Transfer Protocol, vsftpd, ProFTPD, anonymous FTP
attack: T1048.003, T1071.002, T1040, T1110
events: ref-network-telemetry-zeek
links: service-ftps, service-ssh, attack-data-exfiltration, attack-brute-force-and-password-guessing
source: RFC 959, FTP | https://www.rfc-editor.org/rfc/rfc959
source: RFC 2577, its security problems | https://www.rfc-editor.org/rfc/rfc2577
source: vsftpd, its settings | https://security.appspot.com/vsftpd/vsftpd_conf.html
source: Zeek, the FTP log | https://docs.zeek.org/en/master/scripts/base/protocols/ftp/info.zeek.html

FTP is one of the oldest ways to move files between computers. It uses one connection for orders, and another for each file.

Nothing is encrypted, so passwords and files can be read on the way. Many servers let anybody in as "anonymous", and some were never meant to.

### Steps
who: you = Your computer | has a file to send | laptop
who: srv = FTP server | listens on port 21 | server

you > srv: "USER r.lopez", "PASS ..."
Both lines travel as plain text.
log: srv | Zeek ftp.log | on your network
user = r.lopez ~ anonymous ! Anybody at all may sign in with this name.
password = <hidden>

srv > you: "Meet me on port 51022"
Each file gets a connection of its own. The server names a port and waits.
quiet: This is why firewalls find FTP awkward. ~ In the older way round, the client names the port, and can point the server at somebody else's computer.

you > srv: "STOR report.pdf"
STOR sends a file, and RETR fetches one.
log: srv | Zeek ftp.log | on your network
command = STOR
arg = ftp://192.0.2.44/reports/report.pdf ~ ftp://203.0.113.9/in/finance-2026.7z ! A packed archive, going to a server that nobody here knows.
file_size = 48213 ~ 9126805504
reply_code = 226

### Check
- Try to sign in as "anonymous" to each server you own, and see what you can read and write.
- List transfers that went out of your network, largest first.
- Find out what still uses it. Printers, tills and old partners are common.

### Normal
Scheduled jobs that move the same files at the same hour. People rarely use it by hand now.

### Stop
- Replace it with SFTP, which comes with SSH and needs one port.
- Turn off anonymous sign-in, and never let it write.
- Let servers reach only the outside addresses that a job really needs.

### Find
Settings | /etc/vsftpd.conf | Linux | path | On Red Hat systems, /etc/vsftpd/vsftpd.conf. Look for anonymous_enable.
The log | /var/log/vsftpd.log or /var/log/xferlog | Linux | path | Each file, with who sent it and how large it was.
On Windows | %SystemDrive%\inetpub\logs\LogFiles\FTPSVC1 | Windows | path | When IIS provides the service.

## ftps
ports: 989, 990
also: FTP over TLS, FTP over SSL, managed file transfer, MOVEit
attack: T1048.002, T1190, T1657
events: ref-network-telemetry-zeek
links: service-ftp, attack-data-exfiltration, service-https-tls
source: RFC 4217, securing FTP with TLS | https://www.rfc-editor.org/rfc/rfc4217
source: CISA, the MOVEit attacks | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-158a
source: vsftpd, its settings | https://security.appspot.com/vsftpd/vsftpd_conf.html
source: Zeek, the TLS log | https://docs.zeek.org/en/master/scripts/base/protocols/ssl/main.zeek.html

FTPS is FTP inside TLS, the same encryption that websites use. It is not SFTP, which is a part of SSH and has nothing to do with FTP.

Banks and suppliers swap files this way, so the servers hold other companies' secrets. In 2023 one gang stole from thousands of organisations through a hole in a single file transfer product.

### Steps
who: you = Partner | sends a file each night | ship
who: srv = File transfer server | faces the internet | server

you > srv: "Encrypt this first"
On port 990 the encryption is there from the start. On port 21 the client asks for it with AUTH TLS.
log: srv | Zeek ssl.log | on your network
id.orig_h = 192.0.2.60 ~ 198.51.100.61 ! Not a partner's address.
id.resp_p = 990
validation_status = ok

you > srv: "I am the bank, here is a file"
The network cannot see the name, the password or the file any more.
quiet: Only the server knows. Send its own log to your log server. ~ If the server itself has been broken into, its log cannot be trusted. Look at the copy you sent elsewhere.

srv > you: "Received"
Compare what you expected with what left the building.
log: srv | Zeek conn.log | on your network
orig_bytes = 48211930
resp_bytes = 20418 ~ 96126805504 ! The server sent out ninety-six gigabytes. Partners send files in. They do not fetch everything.

### Check
- Ask how long files stay on the server. The best answer is hours.
- Look at every program and web page on the server that is newer than the last update.
- Match each connection with a partner on your list.

### Normal
The same partners, at the same hour, with files of about the same size.

### Stop
- Install updates for the product on the day they come out.
- Allow only your partners' addresses.
- Delete each file as soon as it has been collected.

### Find
Is it on? | ssl_enable=YES in /etc/vsftpd.conf | Linux | path | Also check force_local_logins_ssl, or passwords may still go in the clear.
Test it | openssl s_client -connect files.example.com:21 -starttls ftp | Linux | command | For port 990, leave out -starttls ftp.

## tftp
ports: 69
also: Trivial File Transfer Protocol, PXE, network boot, Smart Install
attack: T1602.002, T1105, T1542.005
events: ref-network-telemetry-zeek
links: artefact-network-device-configuration-backups, attack-snmp-abuse, service-ftp
source: RFC 1350, TFTP | https://www.rfc-editor.org/rfc/rfc1350
source: MITRE ATT&CK, starting from a TFTP server | https://attack.mitre.org/techniques/T1542/005/
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

TFTP is a file copy with everything taken out: no names, no passwords, no list of files. It is small enough to fit in a device that has not started yet.

Switches, phones and new computers fetch their settings and their first program with it. If you can guess a file's name you can have it, and switch settings hold passwords.

### Steps
who: you = Switch | saving its settings | switch
who: srv = TFTP server | listens on port 69 | server

you > srv: "Write: sw-floor2-confg"
One packet, with the name of the file. Nobody asks who you are.
log: srv | Zeek conn.log | on your network
proto = udp
id.orig_h = 10.0.0.21 ~ 10.0.4.12 ! A desk computer. It may be guessing file names, or sending one of its own.
id.resp_p = 69

srv > you: "Go on", from another port
The rest of the conversation moves to a new pair of ports.
quiet: Firewalls and logs see two unrelated conversations. ~ Look for a second conversation between the same two addresses in the same second. That is the file.

you > srv: The file, piece by piece
Blocks of 512 bytes, and a receipt for each one.
log: srv | Zeek conn.log | on your network
orig_bytes = 20418
resp_bytes = 160 ~ 48211930 ! Far more than receipts. A file came the other way.
id.resp_h = 10.0.0.5 ~ 203.0.113.9 ! On the internet. No device should be sending its settings there.

### Check
- Try to fetch a likely name, such as startup-config, and see whether the server gives it to you.
- Look at the dates in the server's folder. A new start-up file deserves a question.
- Search for TFTP that crosses the edge of your network. There is never a good reason.

### Normal
Bursts when switches are backed up, phones restart, or new computers are installed.

### Stop
- Use SCP or HTTPS for backups, on devices that can.
- Keep it on the management network, and make the folder read-only.
- Turn off Smart Install on Cisco switches, as it let strangers fetch and replace settings.

### Find
The folder | /srv/tftp or /var/lib/tftpboot | Linux | path | Set in /etc/default/tftpd-hpa on Debian and Ubuntu.
On a switch | show running-config, then find "tftp" | Network | command | Shows where it sends its backups.

## nfs
ports: 2049
also: Network File System, exports, no_root_squash, mount
attack: T1039, T1021, T1135, T1048
events: ref-network-telemetry-zeek, ref-linux-journalctl-and-linux-logging
links: service-rpcbind, service-smb, attack-ssh-authorized-keys-persistence
source: RFC 7530, NFS version 4 | https://www.rfc-editor.org/rfc/rfc7530
source: Linux manual, exports | https://man7.org/linux/man-pages/man5/exports.5.html
source: Linux manual, the mount service | https://man7.org/linux/man-pages/man8/rpc.mountd.8.html

NFS lets Linux computers use a folder on another machine as if it were their own.

In its usual setting there is no password. The server checks which computer is asking, then believes whatever user number it is told. Anybody who is root on an allowed computer can become any user on the share.

### Steps
who: you = Web server | needs shared files | server
who: srv = File server | shares /srv/data | db

you > srv: "I would like /srv/data"
The server looks at the address, and compares it with a list.
log: srv | systemd journal | on the file server
SYSLOG_IDENTIFIER = rpc.mountd
MESSAGE = authenticated mount request from 10.0.8.3:812 for /srv/data (/srv/data) ~ authenticated mount request from 10.0.4.12:790 for /srv/data (/srv/data) ! A desk computer. The list is wider than it should be.
then: Version 4 does not use this step. For the same record there, start the service with --log-auth.

you > srv: "I am user 1001. Open this"
The number comes from the asking computer. Nothing proves it.
log: srv | Zeek conn.log | on your network
id.orig_h = 10.0.8.3 ~ 10.0.4.12 ! The desk computer again, and now it says that it is whoever owns the files.
id.resp_p = 2049

srv > you: The contents
It feels like a local disk, so large copies look like ordinary work.
quiet: NFS keeps no record of which files were read. ~ Only the size gives it away. A web server that suddenly reads the whole share is copying it.

### Check
- Run showmount against your own servers from a desk computer, and see what it lists.
- Look for "no_root_squash" and for a bare star in the list of who may connect.
- Search the share for programs that run as root, and for keys placed in home folders.

### Normal
A few servers, connected all day, moving a lot of data. Desk computers seldom have a reason to connect.

### Stop
- Name each computer that may connect, and never use a star.
- Leave root_squash on, which is the default.
- Use sec=krb5p where you can. It asks for proof, and encrypts the files on the way.

### Find
What is shared | /etc/exports and /etc/exports.d/ | Linux | path | One line for each folder.
What is really shared now | sudo exportfs -v | Linux | command | Shows the default settings too.
What this computer uses | findmnt -t nfs,nfs4 | Linux | command | Permanent ones are in /etc/fstab.
Seen from outside | showmount -e server01 | Linux | command | Works only where version 3 is allowed.

## iscsi
ports: 3260
also: SAN, storage network, IQN, block storage
attack: T1039, T1005, T1486
events: ref-network-telemetry-zeek
links: service-nfs, artefact-vm-snapshots-and-disk-images, attack-ransomware
source: RFC 7143, iSCSI | https://www.rfc-editor.org/rfc/rfc7143
source: Microsoft, iSCSI Target Server | https://learn.microsoft.com/en-us/windows-server/storage/iscsi/iscsi-target-server
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

iSCSI plugs a server into a disk that is somewhere else on the network. To the server it looks like a drive inside its own case.

Whoever connects gets the raw disk, underneath all file permissions. Those disks often hold databases and whole virtual machines, and many are protected by nothing but the name that the server gives.

### Steps
who: you = Server | needs a disk | server
who: san = Storage box | has many | bucket

you > san: "Which disks do you have?"
The storage box answers with a list of names.
log: san | Zeek conn.log | on your network
id.orig_h = 10.0.20.11 ~ 10.0.4.12 ! Not on the storage network. Nobody at a desk needs a raw disk.
id.resp_p = 3260

you > san: "I am iqn.2026-01.example:db01"
A server gives its name, and a password if you set one up.
quiet: The storage box keeps its own log, and each maker words it differently. ~ The name can be typed in by anybody. Two computers using one name will also damage the disk.

you > san: Read and write blocks
The storage box sees numbered blocks, not files.
log: san | Zeek conn.log | on your network
duration = 604790.1 ~ 3610.4 ! An hour. Real servers stay connected for months.
resp_bytes = 96126805504

### Check
- Look at port 3260 from an ordinary desk. You should not be able to reach it.
- List which server may use each disk, and take away the ones that are gone.
- Ask whether passwords are switched on, for both directions.

### Normal
The same few servers, connected without a break, on a network that carries nothing else.

### Stop
- Give storage a network of its own, with no way in from anywhere else.
- Turn on CHAP, and use a long password for each server.
- Encrypt the disks themselves, as the protocol sends everything in the clear unless IPsec is added.

### Find
Connections from Linux | sudo iscsiadm -m session -P 3 | Linux | command | Shows the disk behind each connection.
Saved passwords on Linux | /etc/iscsi/iscsid.conf | Linux | path | Often left readable by everybody.
Connections from Windows | Get-IscsiSession | Windows | command | Run it on the server that uses the disk.

## rsync
ports: 873
also: rsyncd, backup, mirror
attack: T1048, T1039, T1190
events: ref-linux-journalctl-and-linux-logging
links: attack-data-exfiltration, service-ssh, artefact-database-backups-and-dumps
source: rsync, settings for the service | https://download.samba.org/pub/rsync/rsyncd.conf.5
source: rsync, the lines it logs | https://github.com/RsyncProject/rsync/blob/master/clientserver.c
source: CERT, holes found in 2025 | https://www.kb.cert.org/vuls/id/952657

rsync copies folders, and sends only the parts that have changed. Backups and download mirrors depend on it.

It can run through SSH, which is safe, or as a service of its own, which encrypts nothing and often asks for no password. Whole backups have been found on the internet that way.

### Steps
who: you = Backup job | runs at night | server
who: srv = rsync service | shares "backups" | bucket

you > srv: "What do you have?"
Shared folders are called modules. The service lists them for anybody who asks.
log: srv | rsync log | on the server
message = connect from backup01 (10.0.8.9) ~ connect from UNKNOWN (198.51.100.21) ! From the internet, and with no name of its own.

you > srv: "Open 'backups'"
A module may ask for a name and password, or may not.
log: srv | rsync log | on the server
message = rsync to backups/ from svc_backup@backup01 (10.0.8.9) ~ rsync on backups/ from UNDETERMINED@UNKNOWN (198.51.100.21) ! "On" means that files are being read. Nobody had to sign in.

srv > you: Only what changed
The two compare checksums, and send the difference.
log: srv | rsync log | on the server
message = sent 912004 bytes  received 48211930 bytes  total size 9126805504 ~ sent 9126805504 bytes  received 20418 bytes  total size 9126805504 ! Everything went out, since the other side had none of it.

### Check
- Ask for the list of modules from outside your network, and from a desk.
- Look for modules that need no password, and for any that let people write.
- Check the version. Several serious holes were made public in January 2025.

### Normal
One job, from one server, at one time each night, sending a small part of the whole.

### Stop
- Run it through SSH, and turn the service off.
- If you need the service, set "hosts allow", "auth users" and "read only" on every module.
- Hide it from the internet, unless you run a public mirror.

### Find
Settings | /etc/rsyncd.conf | Linux | path | Each name in square brackets is a module.
Its passwords | The file named after "secrets file" | Linux | file | Plain text, one line for each user.
Is it running? | ss -tlnp 'sport = :873' | Linux | command | Copies made through SSH do not need it.

## rpcbind
ports: 111
also: portmapper, sunrpc, NFS, NIS, rpcinfo
attack: T1046, T1498.002
events: ref-network-telemetry-zeek
links: service-nfs, attack-port-scanning-and-service-discovery, service-rpc-dcom-endpoint-mapper
source: RFC 1833, how programs are found | https://www.rfc-editor.org/rfc/rfc1833
source: Linux manual, rpcbind | https://man7.org/linux/man-pages/man8/rpcbind.8.html
source: Shadowserver, open portmappers | https://www.shadowserver.org/what-we-do/network-reporting/open-portmapper-report/

rpcbind is an old Unix directory. Some programs, NFS above all, take whatever port is free, and rpcbind tells callers which one that was.

It tells strangers too, so it saves a scanner the trouble. It answers over UDP, and a small question gets a larger answer, so it is also used to flood other people.

### Steps
who: you = Computer | looks for NFS | laptop
who: map = rpcbind | knows the ports | app
who: nfs = The mount service | on some port | server

nfs > map: "I am on port 20048"
Each program signs in when it starts.
quiet: This happens inside one machine, and is not logged. ~ An intruder's program could sign in under a trusted name. Compare the list with what is really running.

you > map: "What is running here?"
One question brings back the whole list.
log: map | Zeek conn.log | on your network
id.orig_h = 10.0.8.3 ~ 192.0.2.200 ! Never seen before, and it did not come back for the answer. The address is probably forged, and belongs to the victim.
id.resp_p = 111
proto = tcp ~ udp ! Over UDP the sender's address can be faked.

you > nfs: "Hello, port 20048"
With the number in hand, the caller goes straight there.
log: nfs | Zeek conn.log | on your network
id.resp_p = 20048

### Check
- See which servers answer on port 111 from outside. None should.
- On each one that runs it, ask what needs it. NFS version 4 does not.
- Compare the bytes in with the bytes out. Much more out, to one address, is a flood that you are part of.

### Normal
A few questions when a server starts, or mounts a folder with an old version of NFS.

### Stop
- Turn it off wherever nothing uses it.
- Where it must run, let only the computers that mount folders reach it.

### Find
What it knows | rpcinfo -p localhost | Linux | command | Program, version and port.
Turn it off | sudo systemctl disable --now rpcbind.socket rpcbind.service | Linux | command | Both parts, or the first one starts the second again.

## git-protocol
ports: 9418
also: git daemon, git://, code repository
attack: T1213.003, T1552.001, T1195.002
events: ref-linux-journalctl-and-linux-logging
links: artefact-source-repositories-containing-secrets, artefact-git-credential-stores-and-personal-access-tokens, attack-supply-chain-compromise
source: Git, the git daemon | https://git-scm.com/docs/git-daemon
source: Pro Git, ways to share code | https://git-scm.com/book/en/v2/Git-on-the-Server-The-Protocols
source: Git, the lines it logs | https://github.com/git/git/blob/master/daemon.c

This is Git's own way of handing out code: fast, simple, and with no sign-in and no encryption at all.

It was made for public projects. If it is used inside a company, anybody who can reach the port can copy the code, with its whole history and any password that was ever saved in it.

### Steps
who: you = Developer | wants the code | laptop
who: srv = git daemon | shares a folder | server

you > srv: "Give me /shop.git"
The request names a repository, and nothing else. There is no "who are you?"
log: srv | systemd journal | on the server
SYSLOG_IDENTIFIER = git-daemon
MESSAGE = Request upload-pack for '/shop.git' ~ Request receive-pack for '/shop.git' ! Somebody is sending changes in, and this service cannot tell who. It has to be switched on by hand.
then: These lines appear only if the service was started with --verbose, and with --syslog.

srv > you: "Here is what I have"
A list of branches, and the latest number on each.
quiet: The answer is not logged. ~ Nor is anything that was changed on the way. Nothing proves that the code is the same as on the server.

srv > you: The whole history
Every version of every file, packed small.
log: srv | Zeek conn.log | on your network
id.orig_h = 10.0.4.12 ~ 198.51.100.21 ! A copy of your code has left the building.
id.resp_p = 9418
resp_bytes = 48211930

### Check
- Look for port 9418 on your own network. Most companies have none, and do not know about the one they have.
- For each one, ask whether every repository in it is meant to be public.
- See whether receive-pack is switched on anywhere.

### Normal
Rare. Public project servers offered it for speed, and most have moved to HTTPS.

### Stop
- Use HTTPS or SSH, which know who is asking.
- If you must keep it, share only copies that hold nothing secret, and leave writing off.

### Find
Is it running? | ss -tlnp 'sport = :9418' | Linux | command | The program is called git-daemon.
What it may share | find / -name git-daemon-export-ok | Linux | command | A repository is shared only if it holds this empty file, unless --export-all is used.
Old links in projects | git config --get-regexp 'remote.*url' | Any | command | Look for addresses that begin with git://.
