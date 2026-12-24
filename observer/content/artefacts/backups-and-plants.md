# Backups, networks and factories

reviewed: 2026-12-24

## database-backups-and-dumps
also: SQL dump, mysqldump, pg_dump, .bak, bacpac, customers.sql
attack: T1213.006, T1005, T1530
events: evt-4688, ref-linux-auditd-and-linux-auditing
links: attack-exposed-object-storage, attack-data-exfiltration, service-postgresql, service-mysql-mariadb, service-microsoft-sql-server
source: PostgreSQL, pg_dump | https://www.postgresql.org/docs/current/app-pgdump.html
source: MariaDB, mariadb-dump | https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump
source: Microsoft, encrypting a backup | https://learn.microsoft.com/en-us/sql/relational-databases/backup-restore/backup-encryption
source: MITRE ATT&CK, Databases | https://attack.mitre.org/techniques/T1213/006/

A dump is a whole database turned into one file, so that it can be put back later or moved somewhere else. Often it is plain text, which anybody can read.

The database asks who you are, and writes down what you do. The file does neither. Copies made "for testing" end up on laptops, in shared folders and in open cloud storage, with every customer in them.

### Inside
title: The start of a dump, and a few lines from the middle.
-- PostgreSQL database dump
-- Dumped from database version {1:16.4}
CREATE TABLE {2:public.customers} (id integer, email text, {3:password_hash text});
COPY public.customers (id, email, password_hash) FROM stdin;
{4:1	r.lopez@mail.example	$2b$12$Qx7...}
{4:2	m.chen@mail.example	$2b$12$aP0...}

1. The version
It tells a thief which known holes to try on the live one.

2. A table
The names say where the good parts are.

3. The columns
Passwords here are scrambled. Look for others that are not, such as bank details.

4. The people
One line for each. This is what you have to report when the file is lost.

### Opened
log: Audit log, programs started | on the database server
exe = /usr/bin/pg_dump
proctitle = pg_dump -Fc shop -f /backup/shop-2026-12-23.dump ~ pg_dump shop -t customers -f /tmp/.c.sql ! One table, into a hidden file in /tmp.
auid = unset ~ a.khan ! The nightly job has nobody behind it. This was a person.

### Check
- Find every copy: on the server, in shared folders, in the cloud, on laptops.
- Look for large transfers out in the hours after it was made.
- Work out whose data was in it, and tell your data protection officer today. The law gives you little time.

### Normal
One job each night, writing to one place, and old files that are deleted on time.

### Stop
- Encrypt dumps as they are made, with a key that is not on the same server.
- Use made-up data for testing.
- Set a day on which each copy is deleted.

### Find
Usual endings | .sql, .dump, .bak, .bacpac, .sql.gz | Any | file | Search home folders and shared folders.
SQL Server's list of backups | SELECT database_name, backup_finish_date, user_name FROM msdb.dbo.backupset ORDER BY backup_finish_date DESC | Any | query | Shows who made each one.
In a website's folder | sudo find /var/www -name '*.sql*' -o -name '*.bak' | Linux | command | Anybody could download these.

## vm-snapshots-and-disk-images
also: VMDK, VHDX, AVHDX, checkpoint, .vmem, EBS snapshot, golden image
attack: T1578.001, T1003.003, T1005
events: evt-4688, ref-windows-windows-event-logs-and-audit-policy
links: attack-public-cloud-snapshot-sharing, attack-ntdsdit-theft, artefact-system-state-and-directory-backups, artefact-lsass-memory
source: Microsoft, checkpoints in Hyper-V | https://learn.microsoft.com/en-us/windows-server/virtualization/hyper-v/checkpoints
source: AWS, snapshots of disks | https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html
source: William Lam, the events of vCenter | https://github.com/lamw/vcenter-event-mapping/blob/master/vsphere-8.0.md
source: Volatility, reading the memory of a virtual machine | https://github.com/volatilityfoundation/volatility3/blob/develop/volatility3/framework/layers/vmware.py
source: MITRE ATT&CK, Create Snapshot | https://attack.mitre.org/techniques/T1578/001/

A virtual computer is really just a few large files on a bigger one. A snapshot is a copy of them at one moment, so that you can go back if an update goes wrong.

Copy the files and you have the whole computer, with nobody asking for a password. If the memory was saved as well, you also have everything that was open at that moment. Security software inside the machine sees nothing.

### Inside
title: The folder of one virtual domain controller on VMware.
{1:DC01.vmx}
{2:DC01.vmdk}
{3:DC01-000001.vmdk}
{4:DC01-Snapshot2.vmsn}
{5:DC01-Snapshot2.vmem}

1. The settings
How much memory it has, and which disks belong to it.

2. The disk
Can be opened on any computer, like a folder. The company's passwords are in it.

3. What has changed
Since the snapshot, new data goes in here.

4. The state
What the machine was doing when the snapshot was taken.

5. The memory
As good as a copy of LSASS, and of every other program. It is there only if somebody ticked "include memory".

### Opened
log: vSphere events | on the vCenter server
eventTypeId = vim.event.VmPoweredOnEvent ~ vim.event.VmClonedEvent ! Somebody has made a second copy of a domain controller, disks and all.
userName = CORP\backup-svc ~ CORP\j.smith
vm = DC01
then: A snapshot is listed as a task, "Create virtual machine snapshot". Look for one just before.

### Check
- List all snapshots, with their owners and dates. Ones that nobody can explain need a closer look.
- Look for new machines that were made from the disk of an old one.
- In the cloud, look for snapshots that are shared with another account, or with everybody.

### Normal
Backup software makes a snapshot of each machine every night, and deletes it a few minutes later.

### Stop
- Encrypt the disks of virtual machines, so that a copy is no use without the key.
- Give the right to make snapshots and open datastores to as few people as you can.
- Keep domain controllers apart, with administrators of their own, on the virtual side too.

### Find
Hyper-V | .vhdx and .avhdx files, by default below C:\ProgramData\Microsoft\Windows\Hyper-V and C:\Users\Public\Documents\Hyper-V | Windows | path | Get-VMSnapshot * lists the checkpoints.
VMware | /vmfs/volumes/<datastore>/<name>/ | Any | path | On the ESXi host.
AWS | aws ec2 describe-snapshots --owner-ids self | Any | command | Then look at who may use each one.
Open to everybody? | aws ec2 describe-snapshots --restorable-by-user-ids all --owner-ids self | Any | command | An empty list is what you want.

## network-device-configuration-backups
also: router config, switch configuration, startup-config, running-config, Oxidized, RANCID, firewall backup
attack: T1602.002, T1552.001
events: ref-network-telemetry-zeek
links: attack-snmp-abuse, service-tftp, service-snmp, service-tacacs-plus
source: MITRE ATT&CK, Network Device Configuration Dump | https://attack.mitre.org/techniques/T1602/002/
source: Passlib, Cisco's type 7 | https://passlib.readthedocs.io/en/stable/lib/passlib.hash.cisco_type7.html
source: Oxidized, a tool that collects them | https://github.com/ytti/oxidized
source: Nmap, fetching one over SNMP | https://nmap.org/nsedoc/scripts/snmp-ios-config.html

The settings of a router, a switch or a firewall are one long text file. A copy is kept somewhere, so that a broken device can be replaced within the hour.

The file is a map of your network, with some of the keys drawn on it. Several of the ways in which passwords are written in there can be undone by any free website.

### Inside
title: A few lines from a Cisco switch. Long values are cut short.
hostname {1:SW-CORE-B2}
username admin privilege 15 secret {2:9 $9$nhEmQVczB7...}
username old password {3:7 02050D480809}
snmp-server community {4:kestrel-41 RW}
tacacs server TAC01
 address ipv4 {5:10.0.0.12}
access-list 10 permit {6:10.0.9.0 0.0.0.255}

1. Its name
Tells a thief which building and how important.

2. A password that is well kept
Type 9 is slow to guess.

3. A password that is not
Type 7 was only meant to hide it from somebody who looks over your shoulder. This says "cisco", and any tool can tell you so.

4. The word for SNMP
In plain text. RW means that it may change settings too.

5. Another server
Where sign-ins are checked. Its shared key is usually on the next line.

6. Who may manage it
Now a thief knows which network to break into first.

### Opened
log: Zeek conn.log | on your network
id.orig_h = 10.0.0.21
id.resp_h = 10.0.0.9 ~ 10.0.4.66 ! Switches send their settings to the backup server. This is a desk.
id.resp_p = 69
service = tftp
then: With TACACS+, the device also records who typed the command that sent it.

### Check
- Change every password, community and shared key that is in the file, on all devices that share them.
- See who can read the folder or the repository where the copies are kept.
- Compare today's settings with last week's, line by line. New accounts and tunnels stand out.

### Normal
A tool signs in to every device once an hour or once a day, and saves the file if something changed.

### Stop
- Use type 8 or 9 for passwords, and no type 7 at all.
- Collect over SSH, never over TFTP, and encrypt the place where the copies live.
- Turn off Smart Install and writing over SNMP.

### Find
On the device | show running-config, and show startup-config | Network | command | The first is in use now, and the second after a restart.
Oxidized | ~/.config/oxidized/ | Linux | path | Its own settings contain the password that it signs in with.
Search the copies | grep -rE 'password 7|snmp-server community|key 7' <folder> | Linux | command | Each line that it finds can be read by anybody.

## plc-programs-and-logic-backups
also: PLC logic, controller program, logic backup, ladder logic, program upload
attack: T0845, T0889, T0843
events: ref-network-telemetry-zeek
links: attack-plc-logic-modification, service-siemens-s7comm, service-ethernet-ip, artefact-ot-engineering-workstation-project-archives
source: MITRE ATT&CK, Program Upload | https://attack.mitre.org/techniques/T0845/
source: MITRE ATT&CK, Modify Program | https://attack.mitre.org/techniques/T0889/
source: CISA, S7comm for Zeek | https://github.com/cisagov/icsnpp-s7comm
source: Top 20 Secure PLC Coding Practices | https://www.plc-security.com/

A controller runs one program, over and over, many times a second: if the tank is full, close the valve. A copy of that program is kept, so that the plant can start again after a failure.

Read it, and you know how the plant works and where it would hurt. It is also the only thing that can prove whether the program in the controller is still the one your engineers wrote.

### Inside
title: Two rungs of a pump station's program, written as text.
{1:IF Tank_Level > 90.0 THEN}
    Inlet_Valve := FALSE;
END_IF;
{2:IF Pressure > 8.5 THEN}
    {3:Pump_Run := FALSE; Alarm_HighPressure := TRUE;}
END_IF;
{4:(* changed 02.03.2026 AK: limit was 7.0 *)}

1. A limit
This number keeps the tank from running over.

2. A safety rule
If the pressure gets too high, stop.

3. What it does then
Take out this line, and the pump goes on running while the screen looks the same as ever.

4. A note by an engineer
Useful to you, and to somebody who wants to understand the plant. Check that the change was agreed.

### Opened
log: Zeek s7comm_upload_download.log | on the plant network
source_h = 10.10.1.5 ~ 10.10.1.77 ! Not the engineer's computer.
destination_h = 10.10.1.15
function_code = Start Upload
block_type = Organization Block
then: "Upload" means out of the controller. The other direction, a download, changes it.

### Check
- Compare the program in the controller with your copy. The engineering software does this for you.
- Compare the checksum or change counter with the one in the last work report.
- Ask who had a reason to read the program out that day.

### Normal
Read out before and after planned work, and by a backup tool now and then. Never in between.

### Stop
- Keep three copies, one of them on a disk that is not connected to anything.
- Set a password for reading as well as for writing, where the controller has one.
- Write down the checksum of each program, and compare it once a month.

### Find
In the controller | Online, Compare | Any | setting | In Siemens' and Rockwell's software, under slightly different names.
On a memory card | The card in the front of the controller | Any | path | Some models start from it. Whoever can pull it out has the program.
Backup tools | The server of a version control system for plants | Any | path | Guard it like the controllers. It has all of their programs.

## ot-engineering-workstation-project-archives
also: engineering project, EWS archive, PLC project archive, TIA Portal project, Studio 5000, ACD, HMI project
attack: T0882, T0811, T0873
events: evt-4688, evt-4624
links: attack-engineering-workstation-compromise, attack-data-exfiltration, artefact-plc-programs-and-logic-backups, attack-usb-drop-and-baiting
source: MITRE ATT&CK, Theft of Operational Information | https://attack.mitre.org/techniques/T0882/
source: MITRE ATT&CK, Project File Infection | https://attack.mitre.org/techniques/T0873/
source: MITRE ATT&CK, Siemens Project File Format | https://attack.mitre.org/techniques/T0873/001/

The project is everything an engineer knows about a plant, in one folder: the programs, the names of each pump and sensor, the network, the screens that the operators see.

A thief with this can study the plant for months, in peace, on a computer of their own. A changed project is worse still. Stuxnet hid itself in Siemens projects, and spread to whoever opened one.

### Inside
title: What is in an archive that was sent to a contractor.
Pumpstation_North_{1:2026-03-02}.zip
  {2:PLC_1/}          programs and settings of the controller
  {3:HMI_Panel/}      operators' screens
  {4:Tags.xlsx}       4,212 names, with their addresses
  {5:Network.pdf}     drawing, with addresses
  {6:readme.txt}      "Password for the PLC is on page 2"

1. When it was packed
Old archives are still nearly right. Plants change slowly.

2. The programs
With comments, which the controller itself does not keep.

3. The screens
They show which values the operators watch, and so which ones they do not.

4. The names
"Chlorine_Dose_SP" means much more to a stranger than register 40.

5. The network
Every address, and what sits there.

6. A helpful person
There is nearly always one of these.

### Opened
log: Security log, event 5145 | on the file server
Account Name = eng.shared ~ reception ! The front desk has no reason to be in this folder.
Share Name = \\*\Engineering
Relative Target Name = Pumpstation_North\Pumpstation_North.ap19 ~ Pumpstation_North_2026-03-02.zip ! The whole project, ready to carry.
Source Address = 10.10.1.5 ~ 10.0.4.23

### Check
- List who can open the engineering folder. The answer is often everybody in the company.
- Compare the project with an older copy before you load it into anything.
- Ask your contractors what they have, and where it is kept.

### Normal
Two or three engineers open the same projects from the same computers. An archive is made at the end of a job.

### Stop
- Keep projects on a server inside the plant, not on the office's file server.
- Send them to contractors encrypted, and ask for them to be deleted afterwards.
- Open projects from outside on a computer that is not connected to the plant.

### Find
Siemens | Folders with a file ending in .ap and a version number, or .s7p for older ones | Windows | file | An archive ends in .zap and the version.
Rockwell | Files ending in .ACD | Windows | file | The software also keeps older versions beside it, with BAK in the name.
Everywhere else | Email, USB sticks, contractors' laptops, cloud drives | Any | path | Where the old copies are.
