# Windows networking

reviewed: 2026-12-24

## smb
ports: 445
also: CIFS, Samba, file sharing, shared folder, SMB signing, administrative shares, ADMIN$, C$
attack: T1021.002, T1557.001, T1570, T1486
events: evt-5140, evt-4624, ref-network-telemetry-zeek
links: attack-ntlm-relay, attack-smb-and-admin-share-lateral-movement, attack-ransomware, fundamentals-network-file-access, service-netbios
source: Microsoft, SMB security | https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-security-hardening
source: Microsoft, finding and removing SMBv1 | https://learn.microsoft.com/en-us/windows-server/storage/file-server/troubleshoot/detect-enable-and-disable-smbv1-v2-v3
source: Microsoft, event 5145 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5145
source: Zeek, the SMB logs | https://docs.zeek.org/en/master/logs/smb.html
source: MITRE ATT&CK, admin shares | https://attack.mitre.org/techniques/T1021/002/

SMB is how Windows shares folders and printers. It also carries many of the orders that computers give each other behind the scenes.

An administrator can write to any disk and start programs through it, so attackers move from one computer to the next this way. Ransomware uses it to reach every shared folder at once.

### Steps
who: you = Your computer | opens a shared folder | laptop
who: srv = File server | file01 | server

you > srv: "Which version shall we speak?"
They agree on the newest version that both know, and on whether every message will be signed.
log: srv | Zeek conn.log | on your network
id.orig_h = 10.0.4.12
id.resp_p = 445
service = smb
local_resp = T ~ F ! The other end is on the internet. A file sent out this way can take your password hash with it.

you > srv: "I am j.smith"
Usually with a Kerberos ticket. If you type an address in place of a name, Windows falls back to the older NTLM.
log: srv | Security log, event 4624 | on the file server
Logon Type = 3
Account Name = j.smith ~ adm.wong ! An administrator, signing in from somebody else's laptop.
Authentication Package = Kerberos ~ NTLM ! The older way, which can be relayed. Ask why this computer needed it.

you > srv: "Open the Finance folder"
Each shared folder is opened by name, as if it were a disk.
log: srv | Zeek smb_mapping.log | on your network
path = \\file01\Finance ~ \\file01\ADMIN$ ! A hidden share that reaches the Windows folder. Only administrators can open it.
share_type = DISK

you > srv: "Give me budget.xlsx"
Every file that is opened, renamed or deleted passes by here, unless the connection is encrypted.
log: srv | Zeek smb_files.log | on your network
action = SMB::FILE_OPEN ~ SMB::FILE_RENAME ! Thousands of renames in a few minutes is ransomware at work.
name = 2026\budget.xlsx ~ 2026\budget.xlsx.locked

### Check
- Find every computer that opens ADMIN$ or C$ on another one, and match each with an administrator's job.
- Count renames and deletions for each person and minute. People are slow.
- Look for SMB leaving your network. It should never do so.

### Normal
Busy all day between desks and file servers, and very quiet between one desk and another. Backups read everything at night.

### Stop
- Block port 445 from the internet, to the internet, and between desk computers.
- Ask for signing everywhere. Windows 11 24H2 and Server 2025 do so already.
- Remove version 1. Newer Windows does not install it, though old machines may still have it.

### Find
What is shared here | net share | Windows | command | Names that end in $ are hidden from view.
Who is connected now | Get-SmbSession | Windows | command | Run it on the server.
Shares in the registry | HKLM\SYSTEM\CurrentControlSet\Services\LanmanServer\Shares | Windows | registry | One value for each share.
On Linux | /etc/samba/smb.conf | Linux | path | Look for "guest ok = yes".

## netbios
ports: 137, 138, 139
also: NBT, NBT-NS, NetBIOS over TCP/IP, WINS, nbtstat
attack: T1557.001, T1018, T1135
events: ref-network-telemetry-zeek
links: attack-llmnr-nbt-ns-poisoning, service-llmnr, service-smb
source: RFC 1001, NetBIOS over TCP/IP | https://www.rfc-editor.org/rfc/rfc1001
source: RFC 1002, its messages | https://www.rfc-editor.org/rfc/rfc1002
source: Microsoft, turning it off | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/disable-netbios-tcp-ip-using-dhcp
source: Microsoft, moving on from NetBIOS and LLMNR | https://techcommunity.microsoft.com/blog/networkingblog/aligning-on-mdns-ramping-down-netbios-name-resolution-and-llmnr/3290816

NetBIOS is how Windows computers found each other in the 1990s, by shouting a name to everybody nearby. It is still switched on in many places.

Anybody nearby can answer. The computer that asked then tries to sign in to whoever replied, and hands over a password hash.

### Steps
who: you = Your computer | cannot find a name | laptop
who: all = Everybody nearby | the local network | router
who: srv = The one that answers | claims the name | server

you > all: "Who is FILESRV?"
It asks only when DNS and LLMNR had no answer, which often means that somebody made a typing mistake.
log: all | Zeek dns.log | on your network
id.resp_h = 10.0.4.255
id.resp_p = 137
query = FILESRV
qtype_name = NB

srv > you: "That is me"
The first answer wins. Nothing proves that it is true.
log: srv | Zeek dns.log | on your network
query = FILESRV ~ FILESVR ! No computer has this name. An honest network would have stayed silent.
answers = 10.0.4.20 ~ 10.0.4.66 ! The same address answers for every name anybody asks about.

you > srv: Open a session on port 139
Very old systems still share files this way. Newer ones use port 445.
log: srv | Zeek conn.log | on your network
id.resp_h = 10.0.4.20 ~ 10.0.4.66 ! Your computer has just offered its password hash to a stranger.
id.resp_p = 139

### Check
- Ask for a name that cannot exist, and see who answers. Nobody should.
- List what still uses port 139. Old scanners, tills and lab machines are the usual finds.
- See which wrong names are asked for again and again, and correct the shortcut or script behind them.

### Normal
A thin background chatter on older networks, sent to the last address in the range. A modern network can do without it.

### Stop
- Turn it off for every computer at once, with a DHCP option.
- Where one old device needs it, put that device on a network of its own.

### Find
Is it on? | ipconfig /all | Windows | command | Look for "NetBIOS over Tcpip".
Names this computer uses | nbtstat -n | Windows | command | Add -c for the names it has remembered.
The setting | HKLM\SYSTEM\CurrentControlSet\Services\NetBT\Parameters\Interfaces | Windows | registry | NetbiosOptions is 2 when it is off.

## llmnr
ports: 5355
also: Link-Local Multicast Name Resolution
attack: T1557.001
events: ref-network-telemetry-zeek
links: attack-llmnr-nbt-ns-poisoning, service-netbios, service-mdns, attack-ntlm-relay
source: RFC 4795, LLMNR | https://www.rfc-editor.org/rfc/rfc4795
source: Microsoft, moving on from NetBIOS and LLMNR | https://techcommunity.microsoft.com/blog/networkingblog/aligning-on-mdns-ramping-down-netbios-name-resolution-and-llmnr/3290816
source: Microsoft, the policy that turns it off | https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-admx-dnsclient
source: MITRE ATT&CK, answering for other computers | https://attack.mitre.org/techniques/T1557/001/

When DNS does not know a name, Windows asks the computers next to it. LLMNR is that question.

A stranger who says "that is me" is sent the asker's password hash within a second. It takes one free tool and no skill, so penetration testers try it first.

### Steps
who: you = Your computer | mistyped a name | laptop
who: dns = DNS server | does not know it | server
who: near = A neighbour | same network | laptop

you > dns: "Where is filesvr01?"
The usual question comes first.
log: dns | Zeek dns.log | on your network
query = filesvr01.corp.example
rcode_name = NXDOMAIN

you > near: "Does anybody know filesvr01?"
It goes to a group address that every Windows computer listens to.
log: near | Zeek dns.log | on your network
id.resp_h = 224.0.0.252
id.resp_p = 5355
query = filesvr01

near > you: Silence
Nobody owns the name, so nobody replies, and you see an error.
quiet: Nothing to record. This is how it should end. ~ Somebody replied. The answer goes straight to the asker and carries the address of the attacker, who is now waiting for a sign-in on port 445 or 80.

### Check
- Look for any answer that comes from port 5355. Most networks should have none.
- After an answer, see where the asker connected next, and change that person's password.
- Send out a made-up name yourself once a week, as a trap for whoever replies.

### Normal
Questions without answers: typing mistakes, old drive letters, and browsers testing the network. Two or three a minute is common.

### Stop
- Switch on the policy "Turn off multicast name resolution".
- Turn off NetBIOS at the same time, or Windows simply asks that way instead.

### Find
The setting | HKLM\SOFTWARE\Policies\Microsoft\Windows NT\DNSClient | Windows | registry | EnableMulticast is 0 when it is off.
Who listens here | Get-NetUDPEndpoint -LocalPort 5355 | Windows | command | Should come back empty once the policy is in place.
On Linux | resolvectl status | Linux | command | Look for +LLMNR or -LLMNR.

## rpc-dcom-endpoint-mapper
ports: 135, 49152-65535
also: MSRPC, DCOM, DCE/RPC, epmapper, WMI, dynamic ports
attack: T1021.003, T1047, T1187, T1003.006
events: evt-4624, ref-network-telemetry-zeek, ref-windows-wmi-and-wmic
links: attack-windows-service-execution, attack-wmi-event-subscription-persistence, attack-dcsync, attack-ntlm-relay
source: Microsoft, how RPC works | https://learn.microsoft.com/en-us/windows/win32/rpc/how-rpc-works
source: Microsoft, RPC through a firewall | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/configure-rpc-dynamic-port-allocation-with-firewalls
source: Zeek, the RPC log | https://docs.zeek.org/en/master/scripts/base/protocols/dce-rpc/main.zeek.html
source: MITRE ATT&CK, DCOM | https://attack.mitre.org/techniques/T1021/003/

RPC lets one Windows computer ask another to do something: start a service, list its users, copy a directory. Port 135 is the front desk, which tells you which port to go to next.

Nearly all remote management of Windows goes through it, and nearly every attack tool for Windows does too. The port says little. The name of the request says everything.

### Steps
who: you = Your computer | wants something done | laptop
who: map = Port 135 | the front desk | app
who: srv = The program itself | on a high port | server

you > map: "Where do I find WMI?"
Programs pick a new port each time they start, so you have to ask.
log: map | Zeek dce_rpc.log | on your network
id.resp_p = 135
endpoint = epmapper
operation = ept_map

map > you: "Port 49671"
Any number from 49152 to 65535 can come back.
quiet: The answer is part of the same record. ~ Firewalls that let the whole range through let everything through.

you > srv: "Please do this"
The network can see which program was asked and which action, but not the details.
log: srv | Zeek dce_rpc.log | on your network
endpoint = IWbemServices ~ drsuapi ! This is how domain controllers copy the directory to each other.
operation = ExecQuery ~ DRSGetNCChanges ! "Send me the changes, passwords included." If the asker is not a domain controller, that is DCSync.
id.orig_h = 10.0.9.5 ~ 10.0.4.12

### Check
- Search for CreateServiceW, SchRpcRegisterTask and ExecMethod between ordinary computers. Each one starts a program somewhere else.
- Make sure that only domain controllers use drsuapi against each other.
- For any strange request, find the matching sign-in, event 4624, on the computer that was asked.

### Normal
Constant between servers and domain controllers. Desk computers ask domain controllers for things all day, and rarely ask each other.

### Stop
- Block 135 and the high ports between desk computers.
- Never let it be reached from the internet.
- Give servers a small fixed range of ports, so that the firewall rule can be small as well.

### Find
What the front desk knows | portqry -n server01 -e 135 | Windows | command | A free Microsoft tool. Lists each program and its port.
The range in use | netsh int ipv4 show dynamicport tcp | Windows | command | The usual start is 49152.
DCOM permissions | dcomcnfg | Windows | command | Who may start what from another computer.
