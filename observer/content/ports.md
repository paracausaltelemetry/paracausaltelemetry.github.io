# Ports

One entry per port in Observer. `node scripts/build-ports.mjs` turns this file into `observer/data/shards/ports.json` and the port entries in `observer/data/catalog.json`.

- The heading is the number (or range) and a short name.
- `on`: platforms. `proto`: tcp if left out. `also`: other names people search for.
- `attack`: MITRE ATT&CK numbers. `links`: Observer services. `more`: Observer attack pages. `source`: label | address, one or two.
- Then, in order: what it is, why it matters, what to check (three bullets), and what is normal.
- Say only what the sources support. If nobody knows what a port is for, say that.

reviewed: 2026-12-23

## 7 Echo
on: network, linux
proto: tcp, udp
attack: T1498.002
more: port-scanning-and-service-discovery
source: RFC 862, Echo | https://www.rfc-editor.org/rfc/rfc862

Echo sends back whatever it is given. It was written in 1983 for testing networks, and nothing needs it now.

An echo service that answers over UDP can be made to flood somebody else, because the sender's address is easy to fake. Two old services can even be set talking to each other for ever.

- Look for a printer, a switch or an old Unix server answering on 7, and turn off its "simple" or "small" services.
- Check whether UDP 7 answers from outside. That is the version that can be abused.
- See whether discard (9), daytime (13) and chargen (19) are on too. They usually come as a set.

Wake-on-LAN sometimes sends its packet to UDP 7 or 9, which looks odd and is harmless.

## 19 Chargen
on: network, linux
proto: tcp, udp
attack: T1498.002
source: CISA, UDP-based amplification attacks | https://www.cisa.gov/news-events/alerts/2014/01/17/udp-based-amplification-attacks
source: RFC 864, Character Generator | https://www.rfc-editor.org/rfc/rfc864

Chargen sends an endless stream of characters. It was a test tool for printers and slow links.

One small packet to UDP 19 can bring back about 350 times as much data, so it is a favourite for flooding others. Nobody has a good reason to run it.

- Find the device. It is often an old printer, copier or Windows server with Simple TCP/IP Services installed.
- Look for large replies leaving UDP 19 towards one address, which means you are being used in an attack.
- Turn the service off, then block UDP 19 at the edge in both directions.

There is almost no normal use. A vulnerability scanner checking for it is the likeliest innocent cause.

## 20 FTP data
on: network, linux
also: FTP
attack: T1048.003, T1071.002
links: ftp
more: data-exfiltration
source: RFC 959, File Transfer Protocol | https://www.rfc-editor.org/rfc/rfc959

Port 20 carries the files in active FTP. The server connects back from port 20 to the client.

It is where the data moves, so it shows how much left and when. Everything crosses in the clear, so anyone on the path can copy the files.

- Match each transfer to a login on port 21 from the same pair of computers a moment earlier.
- Compare the size with that server's usual day, and look hard at large transfers out of hours.
- Check that connections start from port 20 on the server. A client that starts them is something else using the number.

Old backup jobs, scanners that save to a folder and printers still use active FTP. Passive FTP never touches port 20.

## 21 FTP
on: network, linux
attack: T1110, T1078, T1071.002, T1190
links: ftp
more: brute-force-and-password-guessing, data-exfiltration
source: RFC 959, File Transfer Protocol | https://www.rfc-editor.org/rfc/rfc959
source: Nmap, ftp-anon | https://nmap.org/nsedoc/scripts/ftp-anon.html

Port 21 is where an FTP client logs in and sends its commands. The files go over a second connection.

The password is sent as plain text, and many servers still let "anonymous" in. Attackers guess logins, take what is readable, and leave web shells where an FTP folder is also a website.

- Try an anonymous login on your own server, and see what it can read and write.
- Read the log for many failed logins, then one that worked, from an address you do not know.
- Look for new .php, .aspx or .exe files in any folder the server shares.

Web hosts, printers, cameras and old suppliers still use it on purpose. Ask for SFTP or FTPS instead.

## 22 SSH
on: linux, network
attack: T1021.004, T1110, T1098.004, T1572
links: ssh
more: ssh-abuse, brute-force-and-password-guessing, ssh-authorized-keys-persistence
source: RFC 4251, SSH architecture | https://www.rfc-editor.org/rfc/rfc4251
source: OpenSSH manual pages | https://www.openssh.com/manual.html

SSH gives an encrypted command line on another computer. It also copies files and carries other traffic through a tunnel.

It is the main way into Linux servers, routers and firewalls, so it is guessed at all day, every day. A stolen key works quietly, and a tunnel can reach services that were never meant to be outside.

- Look for "Accepted" lines in the login record from an address or a country you do not expect.
- Read authorized_keys for every account that can log in, and ask about each key nobody recognises.
- Look for long quiet sessions with port forwarding, which is how a tunnel appears.

Constant failed logins are the background noise of the internet. Automation tools, Git and backups also log in many times a day from the same place.

## 23 Telnet
on: network, linux
attack: T1110.001, T1040, T1078.001
links: telnet
more: brute-force-and-password-guessing, on-path-attack
source: RFC 854, Telnet | https://www.rfc-editor.org/rfc/rfc854
source: CISA, the Mirai botnet | https://www.cisa.gov/news-events/alerts/2016/10/14/heightened-ddos-threat-posed-mirai-and-other-botnets

Telnet is a command line with no encryption. Every key pressed, password included, crosses the network in the clear.

It is among the most knocked-on ports on the internet. Mirai and its many copies try a short list of factory passwords on routers, cameras and recorders, then use the device to attack others.

- Find out which device answers, and whether it still has the password it shipped with.
- Look for that device scanning other addresses on 23 and 2323. That means it has joined a botnet.
- Restarting often clears the malware, but it comes back in minutes unless Telnet is off or the password has changed.

Old switches, serial console servers and factory kit may have nothing better. Keep them on a management network that the internet cannot reach.

## 25 SMTP
on: network, cloud
attack: T1071.003, T1566, T1190, T1048.003
links: smtp
more: phishing, business-email-compromise, data-exfiltration
source: RFC 5321, SMTP | https://www.rfc-editor.org/rfc/rfc5321
source: Nmap, smtp-open-relay | https://nmap.org/nsedoc/scripts/smtp-open-relay.html

Port 25 is how mail servers pass messages to each other. People's own mail apps should use 587 or 465 instead.

An open relay lets anyone send mail in your name. An ordinary computer that connects out on 25 is often infected and sending spam. Flaws in mail servers such as Exchange and Exim have also been a way in.

- List every machine that sends on 25. Only your mail servers should.
- Test your server from outside to see whether it passes on mail for somebody else's domain.
- Check the queue and the bounce messages for a sudden jump, which often means an account was taken.

Printers, monitoring tools and web apps often send alerts straight to port 25. Point them at a known internal relay, then block the rest.

## 49 TACACS+
on: identity, network, linux
attack: T1556, T1040, T1110
links: tacacs-plus
more: brute-force-and-password-guessing
source: RFC 8907, TACACS+ | https://www.rfc-editor.org/rfc/rfc8907

TACACS+ checks who may log in to routers and switches, and which commands they may run.

Whoever controls this server controls every network device that trusts it. The body is hidden with an old method that RFC 8907 itself calls obfuscation, not encryption, so a weak shared secret can be recovered from captured traffic.

- Allow only your network devices to reach it, by address, and look for anything else that tries.
- Read the accounting log for commands run by people who were not on shift.
- Watch for devices falling back to local accounts, which happens when the server is knocked out.

A burst of requests after a power cut or a mass configuration change is normal, because every device logs in at once.

## 53 DNS
on: network
proto: udp, tcp
attack: T1071.004, T1572, T1498.002, T1557
links: dns
more: dns-tunnelling, dns-cache-poisoning, c2-beaconing
source: RFC 1035, Domain Names | https://www.rfc-editor.org/rfc/rfc1035
source: CISA, DNS amplification attacks | https://www.cisa.gov/news-events/alerts/2013/03/29/dns-amplification-attacks

DNS turns names into addresses. UDP carries most questions, and TCP carries long answers and copies of whole zones.

Almost every network lets it out, so malware hides commands and stolen data inside the questions. A server that answers strangers can also be used to flood somebody else.

- Look for one computer asking for many long, random names under the same domain.
- List computers that ask outside servers directly instead of yours.
- Try a zone transfer from an address that should not get one. It should be refused.

Content networks, antivirus look-ups and some trackers use long, odd names all day. Learn those domains before you alert on length.

## 67 DHCP server
on: network
proto: udp
also: DHCP
attack: T1557.003, T1498
links: dhcp
more: dhcp-spoofing, rogue-access-point
source: RFC 2131, DHCP | https://www.rfc-editor.org/rfc/rfc2131

The DHCP server listens on UDP 67 and hands out addresses, plus the gateway and DNS server to use.

Clients believe the first answer they get. Somebody on the same network can answer first and send everyone's traffic through their own machine, or use up every address so nobody can join.

- List every device that sends offers from UDP 67. Anything that is not your server is a rogue.
- Check the gateway and DNS server that clients were given against the ones you set.
- Look for one switch port asking for many addresses with different hardware numbers.

The usual rogue is an innocent home router plugged in the wrong way round, or a phone or laptop sharing its connection.

## 68 DHCP client
on: network
proto: udp
also: DHCP
attack: T1557.003
links: dhcp
more: dhcp-spoofing
source: RFC 2131, DHCP | https://www.rfc-editor.org/rfc/rfc2131

A computer listens on UDP 68 for the address it has asked for. Every device that uses DHCP opens it.

The port itself is not the risk, the answer is. A false reply here can change the gateway, the DNS server, or on some VPN clients the route that traffic takes.

- Read the client's lease to see which server it believed, and when.
- Look for options you never set, such as extra routes (option 121) or a proxy address (option 252).
- Compare the time of a strange lease with who joined the network just before.

It is open on nearly every computer and phone. On its own it means nothing.

## 69 TFTP
on: network, linux
proto: udp
attack: T1602.002, T1542.005, T1105
links: tftp
more: living-off-the-land-binaries
source: RFC 1350, TFTP | https://www.rfc-editor.org/rfc/rfc1350
source: Cisco, Smart Install misuse | https://www.cisco.com/c/en/us/td/docs/switches/lan/smart_install/configuration/guide/smart_install/concepts.html

TFTP moves files with no login, no encryption and no list of what is there. Devices use it to start up and to load software.

If you can guess a file name you can have the file. Router and switch configurations hold password hashes and network maps, and attackers have made switches send them out over TFTP.

- Look for any TFTP going to an outside address. It should never happen.
- Try to fetch names such as running-config or startup-config from your own server.
- Check that the server is read only, or new software for a device could be swapped.

Phones, diskless computers, network installs and switch upgrades all use it inside a network, mostly at start-up.

## 79 Finger
on: linux, network
attack: T1087, T1105
more: port-scanning-and-service-discovery, living-off-the-land-binaries
source: RFC 1288, Finger | https://www.rfc-editor.org/rfc/rfc1288
source: LOLBAS, finger.exe | https://lolbas-project.github.io/lolbas/Binaries/Finger/

Finger tells anyone who asks which people have accounts on a computer and when they last logged in.

An open finger service hands over real user names to guess passwords for. In the other direction, Windows still ships finger.exe, and attackers use it to download commands because few people watch port 79.

- Look for Windows computers connecting out on 79, and for finger.exe in process records.
- Query your own old Unix servers and see which names come back.
- Block 79 outbound. Nothing modern will miss it.

A handful of hobby sites and old university servers still run it for fun.

## 80 HTTP
on: web, network
attack: T1190, T1071.001, T1505.003, T1595
links: http, active-directory-certificate-services, aws-ec2-instance-metadata-service, azure-instance-metadata-service, google-cloud-metadata-server
more: web-shell, port-scanning-and-service-discovery, c2-beaconing, server-side-request-forgery
source: RFC 9110, HTTP Semantics | https://www.rfc-editor.org/rfc/rfc9110
source: OWASP Top 10 | https://owasp.org/www-project-top-ten/

Port 80 serves web pages without encryption. Today most sites use it only to send visitors to the secure version on 443.

It is the way in to every flaw in a website, and to the login pages of routers, cameras and printers. Malware also calls home on 80 because nobody blocks it.

- Ask each address on your network for its front page, and list the ones nobody claims.
- Read web logs for odd paths, long queries and POST requests to files that are new.
- Look for programs that are not browsers making regular requests to a bare address.

Certificate renewal, update checks and captive portals need port 80. Cloud servers also read their own settings from 169.254.169.254 on this port.

## 81 Web, second port
on: web, network, linux
also: alternate HTTP, camera web page
attack: T1190, T1078.001
links: http
more: brute-force-and-password-guessing, os-command-injection
source: Trend Micro, the Persirai camera botnet | https://www.trendmicro.com/en_us/research/17/e/persirai-new-internet-things-iot-botnet-targets-ip-cameras.html

Port 81 has no official use. It is where a second web page goes when port 80 is taken, often on cameras and recorders.

Scanners check it because cheap cameras put their login page there and are seldom updated. The Persirai botnet of 2017 spread through cameras on port 81.

- Open the page from inside and see whether it belongs to a camera, a recorder or a forgotten admin tool.
- Check whether the router opened the port by itself through UPnP.
- Look for the device sending traffic to many addresses, which means it is already in use.

Some proxies, control panels and test sites use 81 simply because 80 was busy.

## 88 Kerberos
on: identity, windows
proto: tcp, udp
attack: T1558.003, T1558.004, T1110.003, T1558.001
links: kerberos
more: kerberoasting, as-rep-roasting, password-spraying, golden-ticket
source: RFC 4120, Kerberos | https://www.rfc-editor.org/rfc/rfc4120
source: Microsoft, Kerberos authentication | https://learn.microsoft.com/en-us/windows-server/security/kerberos/kerberos-authentication-overview

Kerberos is how computers in a Windows domain prove who they are. Domain controllers listen on 88 and hand out tickets.

An open 88 marks a machine as a domain controller. Attackers ask it for tickets they can crack offline (Kerberoasting), test user names without a failed login, and forge tickets once they have the krbtgt key.

- Look for one account asking for tickets to many services in minutes (event 4769), above all with RC4.
- Look for many failed pre-authentication events (4771) from one address, which is password guessing.
- Ask why any computer outside the domain is talking to 88.

Every logon and file share uses it, so volume means little. Macs, Linux servers and appliances joined to the domain use it as well.

## 102 Siemens S7comm
on: ot, network
also: S7, ISO-TSAP, ICCP, TASE.2
attack: T0883, T0885, T0843, T1692.001, T0816
links: siemens-s7comm
more: plc-logic-modification, engineering-workstation-compromise
source: CISA AA26-097A, attacks on PLCs | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a
source: Nmap, s7-info | https://nmap.org/nsedoc/scripts/s7-info.html

Port 102 is how engineering software talks to Siemens S7 controllers. Power companies also use it between control centres (ICCP) and to talk to substations (MMS).

Older S7 controllers do as they are told by anyone who can connect. They can be read, reprogrammed or stopped. CISA listed 102 among the ports used in the 2026 attacks on US controllers.

- List every address that connects to a controller. It should be the engineering workstation, the operator screens and little else.
- Look for program downloads and stop commands outside planned work.
- Check from outside that 102 is not reachable, cellular modems included.

Operator screens and data loggers poll controllers every second or so. That steady rhythm is normal, and a new address in it is not.

## 110 POP3
on: network, cloud
attack: T1110, T1114.002, T1040
links: pop3
more: brute-force-and-password-guessing, credential-stuffing
source: RFC 1939, POP3 | https://www.rfc-editor.org/rfc/rfc1939

POP3 lets a mail app collect messages, usually removing them from the server. Port 110 is the version without encryption.

The password crosses in the clear. It also skips the second check that a web login asks for, so stolen passwords are tried here first.

- Look for logins from countries your people are not in, above all several accounts from one address.
- Check that the server refuses a password until the connection is encrypted.
- Find who still uses it, then turn it off for everyone else.

Old mail apps, scanners and ticket systems that read a shared mailbox may still depend on it.

## 111 rpcbind
on: linux, network
proto: tcp, udp
attack: T1046, T1498.002, T1135
links: rpcbind, nfs
more: port-scanning-and-service-discovery
source: RFC 1833, binding protocols for RPC | https://www.rfc-editor.org/rfc/rfc1833
source: Nmap, rpcinfo | https://nmap.org/nsedoc/scripts/rpcinfo.html

The port mapper tells other computers which port each Unix RPC service is using. File sharing over NFS is the usual reason it runs.

It gives strangers a list of what is running, which is the first step towards an open file share. Over UDP it can also be used to flood somebody else.

- Run rpcinfo -p against your own server and see what a stranger would learn.
- If nfs or mountd is listed, check who may mount the shares with showmount -e.
- Block it at the edge, on TCP and UDP. It is never needed from outside.

Many Linux systems start it by default even when nothing uses it. Turn it off on those.

## 113 Ident
on: linux, network
attack: T1087
more: port-scanning-and-service-discovery
source: RFC 1413, Identification Protocol | https://www.rfc-editor.org/rfc/rfc1413

Ident tells a server which user on your computer opened a connection to it. Chat and mail servers used to ask.

It gives away real account names. A Windows computer that listens on 113 is suspicious, because some old chat-controlled bots brought their own ident service so that IRC servers would accept them.

- See which program is listening. On Windows there is no good answer.
- Look for connections to IRC ports such as 6667 from the same computer.
- Reject the port at the firewall instead of dropping it, or old mail servers will wait for a timeout.

IRC networks still check it, so a lone inbound attempt just after joining one is normal.

## 119 NNTP
on: network, linux
attack: T1048, T1213
more: data-exfiltration
source: RFC 3977, NNTP | https://www.rfc-editor.org/rfc/rfc3977

Port 119 carries Usenet, the discussion groups that came before web forums. It is now mostly used to download large files.

It is a quiet way to move a lot of data in or out, and few people look for it. Most of what is shared there is pirated, which brings malware with it.

- Find the computer and the person, and ask what they are downloading.
- Check how much is going out, not only what is coming in.
- Look at 563 too, which is the encrypted version.

A few hobby groups and open source projects still use Usenet for talking.

## 123 NTP
on: network, linux
proto: udp
attack: T1498.002, T1124
links: ntp
source: RFC 5905, NTP version 4 | https://www.rfc-editor.org/rfc/rfc5905
source: CISA, NTP amplification attacks | https://www.cisa.gov/news-events/alerts/2014/01/13/ntp-amplification-attacks-using-cve-2013-5211

NTP keeps clocks right. Logs, certificates and Kerberos all stop making sense when the time is wrong.

Old servers answer a question called monlist with a list of the last 600 computers that spoke to them. A tiny question gives a huge reply, which made NTP a favourite for flooding others.

- Send your own server the monlist question from outside. It should not answer.
- Look for large replies leaving UDP 123 towards one address.
- Check that computers take their time from your servers, and that the offset is small.

Every computer and phone sends a small packet every few minutes. Equal, tiny packets both ways are normal.

## 135 RPC endpoint mapper
on: windows, network
also: RPC/DCOM Endpoint Mapper, MSRPC, DCOM
attack: T1021.003, T1047, T1569.002, T1046
links: rpc-dcom-endpoint-mapper, active-directory-certificate-services
more: windows-service-execution, wmi-event-subscription-persistence, port-scanning-and-service-discovery
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements

Port 135 tells Windows programs which high port to use for a remote call. WMI, scheduled tasks, DCOM and Active Directory all start here.

It is the front door for running commands on another Windows computer. Tools such as wmiexec and dcomexec knock on 135, then move to a port above 49152. The Blaster worm spread through it in 2003.

- Look for workstations talking to each other on 135. They rarely need to.
- Follow the next connection to a high port, and see which process started on the target.
- Check for WmiPrvSE.exe starting cmd.exe or powershell.exe.

Management tools, domain controllers and monitoring servers use it constantly. Learn which servers those are, then look at the rest.

## 137 NetBIOS names
on: network, windows
proto: udp
also: NetBIOS
attack: T1557.001, T1018, T1498.002
links: netbios
more: llmnr-nbt-ns-poisoning, ntlm-relay
source: RFC 1002, NetBIOS over TCP/UDP | https://www.rfc-editor.org/rfc/rfc1002
source: Nmap, nbstat | https://nmap.org/nsedoc/scripts/nbstat.html

UDP 137 is how old Windows networks look up a computer by name when DNS does not know it.

The question goes to everyone nearby, and anyone may answer. Tools such as Responder answer "that is me", and the computer sends them a password hash.

- Look for one computer that answers name questions for many different names.
- Ask for a name that does not exist. If something answers, you have found a poisoner.
- Turn NetBIOS off through DHCP or policy, and see what breaks.

Windows sends these for every mistyped name. The questions are noise, and the answers are what matter.

## 138 NetBIOS datagrams
on: network, windows
proto: udp
also: NetBIOS
attack: T1018
links: netbios
more: port-scanning-and-service-discovery
source: RFC 1002, NetBIOS over TCP/UDP | https://www.rfc-editor.org/rfc/rfc1002

UDP 138 carries short broadcast messages between old Windows computers, such as the ones that build the list in Network Neighbourhood.

It gives away computer names, domain names and roles to anyone listening on the same network. That is a free map, without sending a single packet.

- Listen for a few minutes and see what a guest on that network would learn.
- Look for it crossing between networks. It should stay on one.
- Track down Windows versions old enough to need it, because they need more help than this.

Broadcasts every few minutes from Windows, Samba and some printers are ordinary chatter.

## 139 NetBIOS sessions
on: network, windows
also: NetBIOS
attack: T1021.002, T1135, T1557.001
links: netbios, smb
more: smb-and-admin-share-lateral-movement, ntlm-relay
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements

Port 139 is Windows file sharing the old way, wrapped in NetBIOS. Newer Windows uses 445 for the same thing.

Everything that makes 445 risky works here too: shares, stolen hashes and relaying. People block 445 and forget this one. An open 139 often means a very old system.

- Block it wherever you block 445, or the rule only does half the job.
- See which version of file sharing the server agrees to. SMB1 should be off.
- Look for a computer trying 139 on many others in a row.

Windows often tries 139 and 445 together, so a short attempt that is dropped straight away is normal.

## 143 IMAP
on: network, cloud
attack: T1114.002, T1110, T1040
links: imap
more: credential-stuffing, password-spraying, business-email-compromise
source: RFC 9051, IMAP | https://www.rfc-editor.org/rfc/rfc9051

IMAP lets a mail app read messages while they stay on the server. Port 143 starts without encryption.

A stolen password opens the whole mailbox, often without a second check. Attackers then read quietly for weeks, looking for invoices to alter.

- Look for the same account reading mail from two far apart places on the same day.
- Look for one session that downloads a whole mailbox.
- Check that the server insists on STARTTLS, or move everyone to 993.

Phones open many short sessions a day. Backup and migration tools do read whole mailboxes, so ask before you act.

## 161 SNMP
on: network, linux
proto: udp
attack: T1602.001, T1498.002, T1046
links: snmp
more: snmp-abuse
source: RFC 3411, SNMP architecture | https://www.rfc-editor.org/rfc/rfc3411
source: CISA, reducing the risk of SNMP abuse | https://www.cisa.gov/news-events/alerts/2017/06/05/reducing-risk-snmp-abuse

SNMP lets a monitoring system ask routers, switches, printers and UPS units how they are doing.

Versions 1 and 2 have only a "community string" for a password, sent in the clear, and it is often still "public". It gives away addresses, routes and software. With the write string, an attacker can change the device or copy its configuration.

- Try "public" and "private" against your own devices.
- List who asks. It should be your monitoring server and nobody else.
- Move to version 3 with authentication and encryption, or limit it to one address.

A monitoring system asks thousands of questions every few minutes. That is its job.

## 162 SNMP traps
on: network, linux
proto: udp
also: SNMP
attack: T1040
links: snmp
source: RFC 3416, SNMP protocol operations | https://www.rfc-editor.org/rfc/rfc3416

Devices send warnings to UDP 162 on a monitoring server, such as a link going down or a login that failed.

The messages show how the network is laid out, and older versions carry the community string. False ones can be sent by anybody, which can hide a real alarm in the noise.

- Accept traps only from your own devices, by address.
- Look for "authentication failure" traps, which mean somebody is guessing the string.
- Notice silence. A device that stops sending may be off, or may have been told to.

A flood of traps usually means a cable, not an attack.

## 179 BGP
on: network, linux
attack: T1557, T1498
links: bgp
more: bgp-route-hijacking
source: RFC 4271, BGP-4 | https://www.rfc-editor.org/rfc/rfc4271
source: MANRS | https://manrs.org/

BGP is how networks tell each other which addresses they can reach. Two routers keep one connection open on 179, often for months.

It works on trust. A false announcement can pull somebody's traffic to the wrong place, and cutting the connection can take a network off the internet.

- Allow 179 only between the exact addresses of your neighbours.
- Look for sessions that reset, and for your own address ranges announced by somebody else.
- Sign your routes with RPKI, and turn on a password or TCP-AO between neighbours.

Load balancers, container networks and firewalls also use BGP inside a data centre, so it is not only for internet providers.

## 389 LDAP
on: identity, windows
proto: tcp, udp
attack: T1087.002, T1069.002, T1557.001, T1498.002
links: ldap
more: ntlm-relay, port-scanning-and-service-discovery, password-spraying
source: RFC 4511, LDAP | https://www.rfc-editor.org/rfc/rfc4511
source: Microsoft, LDAP signing | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/enable-ldap-signing-in-windows-server

LDAP is how programs read a directory of users, groups and computers. In a Windows domain, any user can read nearly all of it.

Tools such as BloodHound use it to map every path to an administrator in minutes. Without signing, a relayed login can change the directory. Over UDP, an exposed server can flood others.

- Look for one user or computer that asks for every user, group and computer in one go.
- Require signing and channel binding on domain controllers.
- Check that 389 is closed from outside on both TCP and UDP.

Address books, printers, VPNs and HR systems read the directory all day, usually with a service account and always for the same few fields.

## 406 No common use
on: network, linux
also: IMSP, Interactive Mail Support Protocol
attack: T1046
more: port-scanning-and-service-discovery
source: SANS Internet Storm Center, port 406 | https://isc.sans.edu/data/port/406
source: IANA, IMSP | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=406

Port 406 is registered for IMSP, a mail settings protocol from the 1990s that nobody uses any more.

It turns up in lists of scanned ports, and nobody has published a good reason. The likeliest answer is scanners that work through every number. If something of yours answers here, that is the interesting part.

- Check whether anything on your network listens on 406. The answer should be no.
- If something does, find the program and when it appeared.
- Do not chase the scanning itself. Drop it and move on.

Probes from outside that get no answer need no action.

## 427 SLP
on: network, linux
proto: tcp, udp
also: Service Location Protocol, svrloc
attack: T1498.002, T1190, T1210
more: ransomware
source: CISA, the SLP flaw CVE-2023-29552 | https://www.cisa.gov/news-events/alerts/2023/04/25/abuse-service-location-protocol-may-lead-dos-attacks
source: CISA, ESXiArgs ransomware | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-039a

SLP helps devices on an office network find each other, such as printers and VMware servers.

It was never meant for the internet. In 2023 the ESXiArgs ransomware is thought to have used an old SLP flaw to lock thousands of VMware servers. SLP can also turn one packet into a reply up to 2,200 times bigger.

- Look for VMware ESXi hosts that still run it. New versions have it off.
- Check that UDP and TCP 427 are blocked at the edge.
- Look for one address receiving a flood of replies from yours.

Older Macs, printers and storage units still announce themselves with it inside a network.

## 443 HTTPS
on: web, network
proto: tcp, udp
also: HTTPS/TLS, Encrypted DNS, HTTP/3, QUIC, SSL VPN
attack: T1190, T1071.001, T1573, T1133
links: https-tls, encrypted-dns, active-directory-certificate-services, active-directory-federation-services, docker-registry, oauth-2-and-openid-connect, saml-federation
more: c2-beaconing, vpn-account-abuse, web-shell, adversary-in-the-middle-phishing-and-cookie-theft
source: RFC 8446, TLS 1.3 | https://www.rfc-editor.org/rfc/rfc8446
source: CISA, known exploited vulnerabilities | https://www.cisa.gov/known-exploited-vulnerabilities-catalog

Port 443 carries nearly the whole web, encrypted. UDP 443 is the newer version, HTTP/3.

It is also where VPNs, firewalls and mail servers put their login pages, and flaws in those are among the most used ways into a company. Malware prefers 443 because it is always allowed and hard to look inside.

- Keep a list of every login page you have on 443, with its software version.
- Look for regular, small connections to a new domain from a program that is not a browser.
- Compare certificates. A self-signed or day-old one on a bare address deserves a look.

Nearly everything normal uses it too. Judge the destination, the program and the timing, never the port.

## 444 Exchange back end and spare HTTPS
on: windows, web
also: Exchange Back End, SNPP, alternate HTTPS
attack: T1190, T1505.003
links: https-tls
more: server-side-request-forgery, web-shell
source: Microsoft, Exchange Back End website on port 444 | https://learn.microsoft.com/en-us/exchange/troubleshoot/client-connectivity/owa-ecp-ems-cannot-connect-after-self-signed-certificate-removed
source: DEVCORE, ProxyLogon explained | https://devco.re/blog/2021/08/06/a-new-attack-surface-on-MS-exchange-part-1-ProxyLogon/

On a Microsoft Exchange server, 444 is the hidden half of the website. The public half on 443 passes requests back to it.

The back half trusts the front half. The ProxyLogon flaws of 2021 tricked the front into asking for things on a stranger's behalf, and thousands of mail servers were given web shells.

- Check from outside that 444 is closed. No mail user needs it.
- On Exchange, look for new .aspx files in the front end's folders.
- If it is not Exchange, read the certificate to see what is there.

On the mail server itself, the front talks to the back all day.

## 445 SMB
on: windows, network
attack: T1021.002, T1210, T1557.001, T1486, T1135
links: smb, active-directory-certificate-services
more: smb-and-admin-share-lateral-movement, pass-the-hash, ntlm-relay, ransomware
source: Microsoft, SMB security | https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-security-hardening
source: CISA, WannaCry | https://www.cisa.gov/news-events/alerts/2017/05/12/indicators-associated-wannacry-ransomware

SMB is Windows file and printer sharing. It also carries remote control of services and scheduled tasks.

It is how attackers and ransomware cross a Windows network. WannaCry and NotPetya spread by themselves through a flaw here in 2017. Today a stolen hash and the C$ share do the same job.

- Look for one workstation that connects to many others on 445 within minutes.
- Look for files written to ADMIN$ or C$, then a new service (event 7045).
- Block 445 between workstations, and in both directions at the edge.

File servers and domain controllers are busy on 445 all day. Workstation to workstation is the pattern to question.

## 464 Kerberos password change
on: identity, windows
proto: tcp, udp
also: kpasswd, Kerberos
attack: T1098, T1110
links: kerberos
more: password-spraying
source: RFC 3244, changing Kerberos passwords | https://www.rfc-editor.org/rfc/rfc3244

Port 464 is where a computer changes a password in a Kerberos domain. Domain controllers listen on it.

It is quiet, so it is easy to read. A password changed here by the wrong person locks the owner out and gives the attacker a login that lasts.

- Match each connection to a password change (4723) or reset (4724) and who asked for it.
- Look for resets of administrator and service accounts out of hours.
- Ask why anything other than a domain member is using it.

Computers change their own passwords every 30 days or so, and people do it when they expire. Mondays are busy.

## 465 Mail submission over TLS
on: network, cloud
also: SMTPS, SMTP submission, SMTP
attack: T1110, T1071.003, T1048.002
links: smtp
more: credential-stuffing, business-email-compromise
source: RFC 8314, mail over TLS | https://www.rfc-editor.org/rfc/rfc8314

Mail apps use port 465 to send messages, encrypted from the first byte. RFC 8314 now prefers it to 587.

A stolen mail password works here from anywhere. The account then sends spam or false invoices from a real address, which people trust.

- Look for an account that sends far more mail than it normally does.
- Look for logins from hosting companies, not from homes and offices.
- Make sure old accounts and shared mailboxes cannot sign in with a password alone.

Newsletters, shop systems and scanners send in bursts through one account. Keep a list of them.

## 500 IKE/IPsec
on: network, linux
proto: udp
also: ISAKMP
attack: T1133, T1190, T1110
links: ike-ipsec
more: vpn-account-abuse
source: RFC 7296, IKEv2 | https://www.rfc-editor.org/rfc/rfc7296

UDP 500 is where two VPN gateways agree on keys before an IPsec tunnel starts.

It marks a VPN gateway, which is a good target. Old "aggressive mode" gives away a hash of the shared key that can be cracked offline, and gateways from several makers have had serious flaws in this service.

- Check that aggressive mode is off, or that certificates replace the shared key.
- Compare the gateway's software with the maker's latest advice.
- Look for a tunnel coming up from an address you have no partner at.

Phones on Wi-Fi calling, and remote workers, open these to their providers all the time.

## 502 Modbus/TCP
on: ot, network
attack: T0883, T1692.001, T0836, T0801, T0846
links: modbus-tcp
more: unauthorised-control-commands-and-safety-system-manipulation, port-scanning-and-service-discovery
source: Modbus specifications | https://www.modbus.org/modbus-specifications
source: CISA AA26-097A, attacks on PLCs | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a

Modbus reads and sets values in industrial controllers: a temperature, a pump speed, a valve. It dates from 1979.

It has no password at all. Anyone who can reach the port can read the process and change it. The FrostyGoop malware used plain Modbus to cut the heating to about 600 buildings in Lviv in January 2024.

- List every address that sends write commands (function codes 5, 6, 15 and 16). It should be a short list.
- Check from outside that 502 is closed, and look at cellular routers too.
- Compare setpoints with what the operators believe they are.

Control systems read values every second. Reads from a known server are normal, and writes from a new one never are.

## 512 rexec
on: linux, network
also: r-services, rsh
attack: T1021, T1040
more: brute-force-and-password-guessing
source: IANA, exec | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=512

Rexec runs a command on another Unix computer. It is one of the "r-services" that SSH replaced in the 1990s.

It sends the name and password in the clear. Finding it usually means an old Unix system that has not been looked after, which is worth more to an attacker than the service itself.

- Find the system and its age. Expect AIX, HP-UX or Solaris.
- Check 513 and 514 as well, because the three come together.
- Turn them off in inetd, then see which old script complains.

Some very old batch jobs and clusters still depend on it. Move them to SSH.

## 513 rlogin
on: linux, network
also: r-services, who
attack: T1021, T1078
more: port-scanning-and-service-discovery
source: RFC 1282, BSD Rlogin | https://www.rfc-editor.org/rfc/rfc1282

Rlogin opens a command line on another Unix computer. It can skip the password if the other computer is on a trusted list.

That trust is the flaw. A line with a plus sign in .rhosts or hosts.equiv lets anyone in as that user, and a false address or name can pass as a friend.

- Search home folders for .rhosts files, and read /etc/hosts.equiv.
- Look for logins with no password check in the system log.
- Replace it with SSH keys, which do the same job safely.

Only old Unix systems should have it. On a new server it is a mistake or a trap.

## 514 Syslog
on: network
proto: udp
also: rsh
attack: T1685, T1040, T1498
links: syslog
more: log-clearing-and-defence-impairment
source: RFC 5426, syslog over UDP | https://www.rfc-editor.org/rfc/rfc5426

Devices send their log messages to UDP 514 on a collector. TCP 514 is something else: the old rsh command service.

There is no login, no encryption and no proof of who sent a message. An attacker can read logs as they pass, add false ones, or bury the real ones in rubbish. Lost packets are never sent again.

- Notice which devices went quiet, and when.
- Accept messages only from addresses you know.
- If TCP 514 answers, check for rsh and turn it off.

Firewalls and switches send thousands of lines a second. Move the important ones to 6514, which is encrypted.

## 515 Printer queue (LPD)
on: network, linux, windows
also: LPD, LPR
attack: T1210, T1040
more: port-scanning-and-service-discovery
source: RFC 1179, line printer daemon | https://www.rfc-editor.org/rfc/rfc1179

LPD takes print jobs for printers and old Unix servers. It has no login and no encryption.

Anyone nearby can print, read jobs on their way past, or fill the queue. Printers also keep copies of what they print, and often a password for the office network.

- Check that printers cannot be reached from outside or from guest Wi-Fi.
- Turn off the ways of printing you do not use: 515, 631 and 9100 often all work.
- Change the printer's admin password, which protects the address book and stored logins.

Labels, tills and warehouse systems still print this way every day.

## 520 RIP
on: network, linux
proto: udp
also: Routing Information Protocol
attack: T1557, T1498.002
more: on-path-attack
source: RFC 2453, RIP version 2 | https://www.rfc-editor.org/rfc/rfc2453

RIP is an old way for routers to tell their neighbours which networks they can reach.

Version 1 has no proof of who is speaking. A computer on the same network can announce a better route and have everybody's traffic sent through it. Exposed to the internet, it can also flood others.

- Listen for RIP on office networks. Computers should never hear it.
- Check for routes you did not set, above all a new default route.
- Move to a protocol with authentication, or to fixed routes on a small site.

Some small branch routers and old firewalls still send it because somebody once ticked a box.

## 546 DHCPv6 client
on: network
proto: udp
also: DHCP
attack: T1557, T1557.003
links: dhcp
more: dhcp-spoofing, ntlm-relay
source: RFC 8415, DHCPv6 | https://www.rfc-editor.org/rfc/rfc8415

A computer listens on UDP 546 for its IPv6 settings. Windows asks by default, even where nobody has set up IPv6.

That is the trick behind mitm6. An attacker answers, becomes the DNS server, and relays the logins that follow. It works in many offices that think they have no IPv6.

- Look for DHCPv6 answers on a network where you run no DHCPv6 server.
- Check whether any computer has an IPv6 DNS server you did not set.
- Turn on RA guard and DHCPv6 guard on the switches.

The questions are normal on every Windows network. An answer from an unknown computer is not.

## 547 DHCPv6 server
on: network
proto: udp
also: DHCP
attack: T1557
links: dhcp
more: dhcp-spoofing
source: RFC 8415, DHCPv6 | https://www.rfc-editor.org/rfc/rfc8415

A DHCPv6 server or relay listens on UDP 547 and gives out IPv6 addresses and DNS servers.

If you do not run one and something is listening, that is the finding. A rogue here can quietly become the DNS server for a whole office.

- List what listens on 547. It should be your server, or nothing at all.
- Look for tools such as mitm6 or Python running on a laptop on that network.
- Watch for a computer that suddenly answers for names such as wpad.

Internet routers often run a small DHCPv6 server for the home or branch behind them.

## 548 Apple file sharing (AFP)
on: network, linux
also: AFP, Netatalk
attack: T1021, T1210, T1486
more: ransomware
source: Apple, ports used by Apple products | https://support.apple.com/en-us/103229
source: Netatalk security advisories | https://netatalk.io/security

AFP is the old way Macs shared files. Storage boxes offer it through a program called Netatalk. Apple itself has moved to SMB.

Netatalk has had serious flaws, and home and office storage boxes are updated slowly. Those boxes hold the backups, so ransomware gangs like them.

- Find storage boxes that still offer AFP, and turn it off if no old Mac needs it.
- Update the box's own software, not only its apps.
- Check that Time Machine backups work over SMB before you switch.

Older Macs and Time Machine set-ups may still use it inside a home or studio.

## 554 RTSP
on: network
also: Real Time Streaming Protocol, camera stream
attack: T1125, T1110, T1078.001
more: brute-force-and-password-guessing
source: RFC 7826, RTSP 2.0 | https://www.rfc-editor.org/rfc/rfc7826

RTSP starts and stops a video stream. It is how recorders and apps watch a security camera.

Many cameras show the picture to anyone who asks, or keep the factory password. Strangers can watch, and armed forces have used hacked cameras to see where strikes landed.

- Open the stream from outside your network. You should not be able to.
- Change the password on the camera itself, not only on the recorder.
- Put cameras on a network of their own, with no way out except to the recorder.

A recorder keeps a stream open to each camera day and night, so long and heavy connections inside are normal.

## 587 Mail submission
on: network, cloud
also: SMTP submission, SMTP
attack: T1110.004, T1071.003, T1048.002
links: smtp
more: credential-stuffing, business-email-compromise, phishing
source: RFC 6409, message submission | https://www.rfc-editor.org/rfc/rfc6409

Port 587 is where mail apps hand in messages to send. It asks for a login, then switches to encryption.

Password stealers often send what they find out through 587, using a mailbox the attacker owns. A guessed login here also lets strangers send as you.

- Look for programs that are not mail apps connecting to 587 on the internet.
- Look for many failed logins, across many accounts, from few addresses.
- Require a second check, or app passwords that you can cancel.

Web apps, printers and monitoring tools send mail this way. Each should have its own account, so one leak does not break the rest.

## 623 IPMI/RMCP
on: network, physical
proto: udp
also: BMC, iLO, iDRAC, IPMI and RMCP, IPMI, RMCP, baseboard management controller
attack: T1190, T1110.002, T1078.001
links: ipmi-rmcp
more: ipmi-and-bmc-abuse, brute-force-and-password-guessing
source: CISA, risks of using IPMI | https://www.cisa.gov/news-events/alerts/2013/07/26/risks-using-intelligent-platform-management-interface-ipmi
source: NVD, CVE-2013-4786 (the password hash) | https://nvd.nist.gov/vuln/detail/CVE-2013-4786

IPMI controls a server's management chip, which can turn it on, change its start-up and show its screen even when it is off.

It sits below the operating system, so nothing you install can see it. IPMI 2.0 will hand a password hash to anyone who names a valid user, and that hash can be cracked offline.

- Put every management chip on its own network, and check 623 is closed everywhere else.
- Look for default logins such as ADMIN or root, and for "cipher zero" being accepted.
- Read the chip's own log for new users and virtual discs.

Data centre tools poll these chips for temperature and power. They come from one or two known servers.

## 631 Printing (IPP and CUPS)
on: linux, network
proto: tcp, udp
also: IPP, CUPS
attack: T1210, T1190
more: port-scanning-and-service-discovery
source: RFC 8011, Internet Printing Protocol | https://www.rfc-editor.org/rfc/rfc8011
source: Red Hat, the 2024 CUPS flaws | https://access.redhat.com/security/vulnerabilities/RHSB-2024-002

IPP is the modern way to print. On Linux and Macs the CUPS service listens on 631, normally for that computer only.

In September 2024 a chain of flaws let a packet to UDP 631 add a false printer, which then ran a command when somebody printed. An open printer also shows its owner's name and place.

- Check that CUPS listens on 127.0.0.1 only, unless the machine is a print server.
- Turn off cups-browsed if you do not need printers to appear by themselves.
- Look for new printers that nobody added.

Office printers and print servers use 631 all day inside the network.

## 636 LDAPS
on: identity, windows
also: LDAP over TLS, LDAP
attack: T1087.002, T1649, T1557.001
links: ldap
more: ntlm-relay, shadow-credentials, ad-cs-certificate-abuse
source: Microsoft, LDAP over SSL | https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/enable-ldap-over-ssl-3rd-certification-authority

LDAPS is the directory service inside an encrypted connection from the start.

Encryption stops people reading along. It does not stop a relayed login, which can still be used here to add a certificate or a computer account unless channel binding is on. Your sensors also cannot see the questions.

- Turn on channel binding on the domain controllers.
- Read events 2889 and 3039 on them to see who connects without protection.
- Compare who uses 636 with the list of apps you know.

VPNs, web apps and appliances often use 636 because their makers ask for it.

## 789 Red Lion Crimson
on: ot, network
also: Crimson V3, CR3
attack: T0883, T0843, T0888
more: plc-logic-modification, engineering-workstation-compromise
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: CISA, Red Lion Crimson advisory | https://www.cisa.gov/news-events/ics-advisories/icsa-23-306-01

Port 789 is how Crimson software loads settings into Red Lion operator panels and data loggers.

These panels sit between operators and many makes of controller. Whoever can write to one can change what operators see, and can reach the kit behind it.

- Check from outside that 789 is closed, above all on cellular links.
- Set a password in the Crimson project, and keep a copy of the project offline.
- Look for connections from anything that is not the engineering laptop.

It should be silent except when somebody is loading a new configuration.

## 853 DNS over TLS
on: network, linux
proto: tcp, udp
also: DoT, Encrypted DNS, DNS over QUIC
attack: T1071.004, T1572, T1573
links: encrypted-dns
more: dns-tunnelling, c2-beaconing
source: RFC 7858, DNS over TLS | https://www.rfc-editor.org/rfc/rfc7858

Port 853 carries DNS questions inside encryption, so nobody on the path can read or change them.

That is good for privacy and awkward for a security team, because look-ups to bad domains can no longer be seen. Some malware uses it for that reason.

- Decide which resolver your computers may use, and block 853 to the others.
- Look for programs that carry their own resolver address.
- Remember DNS over HTTPS on 443, which does the same and is harder to spot.

Android phones use it by default when the resolver supports it ("Private DNS").

## 873 rsync
on: linux, network
attack: T1530, T1048, T1083
links: rsync
more: data-exfiltration
source: rsync manual, rsyncd.conf | https://download.samba.org/pub/rsync/rsyncd.conf.5
source: Nmap, rsync-list-modules | https://nmap.org/nsedoc/scripts/rsync-list-modules.html

Rsync copies folders and sends only what changed. Backups and mirrors use it, and on 873 it runs without encryption.

A server with no password lists its folders to anyone and hands them over. Many leaks have been somebody's whole backup on an open rsync. If it can also be written to, an attacker can add files.

- List your own server's modules from outside with rsync and two colons after its name.
- Check for "read only = false" and for modules without "auth users".
- Look for one long, large copy to an unknown address.

Linux mirrors are public on purpose. Backups should run over SSH instead.

## 902 VMware ESXi
on: network, linux
proto: tcp, udp
also: vSphere, VMRC, ESXi
attack: T1133, T1190, T1110
more: ransomware, brute-force-and-password-guessing
source: Broadcom, ports for ESXi | https://ports.broadcom.com/
source: CISA, ESXiArgs ransomware | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-039a

Port 902 carries consoles, disc copies and heartbeats between VMware ESXi hosts and the vCenter server that runs them.

One ESXi host holds many servers, so ransomware crews go straight for it: one login encrypts them all. An open 902 shows where the host is.

- Allow it only between vCenter, the hosts, the backup server and the administrators' network.
- Check the host's version, and that SSH on it is off.
- Look for new local users and for guests being shut down in bulk.

Backup software reads whole discs through 902 at night. That is large and regular.

## 989 FTPS data
on: network, linux
also: FTPS
attack: T1048.002
links: ftps
more: data-exfiltration
source: RFC 4217, securing FTP with TLS | https://www.rfc-editor.org/rfc/rfc4217

Port 989 carries files for implicit FTPS, the encrypted cousin of port 20.

You cannot see the files, but you can still see how much moved and where it went. That is often enough to notice a theft.

- Pair each transfer with a login on 990.
- Compare the volume with the same day last week.
- Check the certificate, and whether the client checks it too.

Few systems use it. Banks, payroll services and government exchanges are the usual ones, on a timetable.

## 990 FTPS
on: network, linux
attack: T1110, T1190, T1048.002
links: ftps
more: brute-force-and-password-guessing, data-exfiltration
source: RFC 4217, securing FTP with TLS | https://www.rfc-editor.org/rfc/rfc4217
source: CISA, the MOVEit attacks | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-158a

Port 990 is FTP with encryption from the first byte. File exchange products for business often offer it.

Those products hold everyone's files in one place. The CL0P gang stole data from thousands of organisations in 2023 through a flaw in one of them, MOVEit, so what matters is the product behind the port.

- Find out which product answers, and its exact version.
- Look for new accounts, and for downloads of many customers' folders by one login.
- Delete files once the other side has collected them.

Business partners connect from fixed addresses, so an allow list is usually easy.

## 993 IMAPS
on: network, cloud
also: IMAP over TLS, IMAP
attack: T1114.002, T1110.004, T1078
links: imap
more: credential-stuffing, business-email-compromise, password-spraying
source: RFC 8314, mail over TLS | https://www.rfc-editor.org/rfc/rfc8314

Port 993 is IMAP with encryption from the start. Most phones and mail apps read their mail through it.

Encryption protects the password on its way, not from being guessed or bought. Old-style logins here often skip the second check, so it stays popular with people trying leaked passwords.

- Turn off password-only logins, and use modern sign-in instead.
- Look for logins from hosting companies, or with an app nobody uses.
- After a takeover, check for forwarding rules as well as changing the password.

A phone reconnects dozens of times a day, and its address changes as its owner travels.

## 995 POP3S
on: network, cloud
also: POP3 over TLS, POP3
attack: T1114.002, T1110.004
links: pop3
more: credential-stuffing
source: RFC 8314, mail over TLS | https://www.rfc-editor.org/rfc/rfc8314

Port 995 is POP3 inside encryption. A mail app collects messages and often deletes them from the server.

An attacker with the password can take a whole mailbox in one go, and may delete it on the way out.

- Look for one session that fetches every message.
- Check who still needs POP3. For most companies the answer is nobody.
- Keep a backup of mail that a client cannot delete.

Help desk and accounts systems sometimes empty a shared mailbox this way every minute.

## 1024 The first ordinary port
on: network, linux, windows
proto: tcp, udp
also: reserved, unprivileged ports
attack: T1571, T1046
more: port-scanning-and-service-discovery
source: RFC 6335, port number ranges | https://www.rfc-editor.org/rfc/rfc6335

Numbers below 1024 are kept for well-known services. Port 1024 itself is reserved, so nothing official lives here.

Old systems handed out their first outgoing connection from 1024, and some routers and games listened on it. Scanners include it mostly because it is a round number.

- List what is listening. An unknown program here needs an explanation.
- Check whether the traffic is just the far end of an outgoing connection.
- On Linux, remember that any user can open 1024 and above.

Old network gear and home routers may start their own connections from it.

## 1080 SOCKS proxy
on: network, linux, windows
also: SOCKS5, SOCKS4
attack: T1090, T1572
more: c2-beaconing, port-scanning-and-service-discovery
source: RFC 1928, SOCKS version 5 | https://www.rfc-editor.org/rfc/rfc1928

A SOCKS proxy passes on any kind of connection for you, so the other end sees the proxy's address and not yours.

Attackers start one on a computer they have taken, then work through it as if they were sitting inside the network. Open ones on the internet are used to hide spam and login guessing.

- See which program is listening. SSH, Chisel and many remote control tools can all start a SOCKS proxy.
- Look for one computer that suddenly connects to many others on many ports.
- Test whether it accepts strangers with no login.

Tor, some developer tools and company proxies use it on purpose, usually on 127.0.0.1 only.

## 1089-1091 Foundation Fieldbus HSE
on: ot, network
proto: tcp, udp
also: FF HSE, ff-annunc, ff-fms, ff-sm
attack: T0885, T0801, T0836
more: unauthorised-control-commands-and-safety-system-manipulation
source: IANA, ff-annunc | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=ff-annunc
source: FieldComm Group, Foundation Fieldbus | https://www.fieldcommgroup.org/technologies/foundation-fieldbus

These three ports carry Foundation Fieldbus over fast Ethernet: device announcements, measurements and network management.

It links transmitters and valves in refineries and chemical works. Like most plant protocols it was built for a closed network, so a stranger on that network can read values and, in places, change them.

- Check that the three ports stay inside the control network.
- List what announces itself on 1089, and compare it with the drawings.
- Look for any laptop that starts sending on 1090.

Devices announce themselves on a timer, so steady small traffic is normal.

## 1099 Java RMI
on: linux, windows, network
also: RMI registry, JMX
attack: T1190, T1210, T1059
more: insecure-deserialization
source: Oracle, Java RMI | https://docs.oracle.com/en/java/javase/21/docs/specs/rmi/index.html
source: Nmap, rmi-vuln-classloader | https://nmap.org/nsedoc/scripts/rmi-vuln-classloader.html

Java programs use RMI to call each other. Port 1099 is the list of what can be called. The JMX management service is often behind it.

RMI passes whole Java objects, and an object made by an attacker can run code when it is unpacked. JMX with no password lets anyone load code, which needs no flaw at all.

- Find the Java program behind it, and check whether JMX is on with authentication off.
- Look for that Java process starting a shell or curl.
- Tie it to 127.0.0.1, or put it behind a firewall.

Monitoring tools connect to JMX on Tomcat, Kafka and Cassandra servers every minute.

## 1194 OpenVPN
on: network, linux
proto: udp, tcp
attack: T1133, T1572, T1078
links: openvpn
more: vpn-account-abuse
source: OpenVPN 2.6 manual | https://openvpn.net/community-resources/reference-manual-for-openvpn-2-6/

OpenVPN joins a computer to another network through an encrypted tunnel, usually over UDP.

A stolen profile file can be the whole login if no password is set. Attackers also install OpenVPN themselves, to keep a way back in that looks like ordinary remote work.

- Match every connected client to a person, and cancel certificates of people who left.
- Look for OpenVPN on a server that should not have it.
- Turn on tls-crypt, so strangers get no answer at all.

Remote workers and links between offices keep a tunnel up for days.

## 1247 iRODS
on: linux, network
also: iRODS, research data storage
attack: T1213, T1078, T1530
more: data-exfiltration, brute-force-and-password-guessing
source: iRODS, configuration | https://docs.irods.org/4.3.4/system_overview/configuration/

iRODS is a storage system that universities and laboratories use for very large sets of data. It listens on 1247.

It often holds research that has not been published, or data about patients. Research networks tend to be open, because people share with other universities.

- Check whether outsiders really need it, and allow only their networks.
- Look for the default administrator, rods, still using the default password.
- Look for one account that fetches whole collections.

Large copies that run for hours are what it is for.

## 1337 Test sites and training labs
on: web, linux
also: Strapi, leet, WASTE
attack: T1190, T1571
links: http
more: authentication-bypass
source: Strapi, server settings | https://docs.strapi.io/cms/configurations/server
source: SANS Internet Storm Center, port 1337 | https://isc.sans.edu/data/port/1337

Strapi, a tool for running website content, starts on 1337. The number also spells "leet", so hackers and students pick it for fun.

A Strapi admin page left open lets the first visitor create the main account. A back door on 1337 is somebody showing off, and still a back door.

- See whether it is Strapi. Its admin page is at /admin.
- Finish the set-up before the site can be reached from outside.
- If it is not a website, find out who started the program.

Security courses and capture the flag games use it on purpose.

## 1433 Microsoft SQL Server
on: windows, network
attack: T1110, T1505.001, T1059.003, T1213.006
links: microsoft-sql-server
more: brute-force-and-password-guessing, sql-injection, ransomware
source: Microsoft, xp_cmdshell | https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/xp-cmdshell-transact-sql
source: Microsoft, securing SQL Server | https://learn.microsoft.com/en-us/sql/relational-databases/security/securing-sql-server

Port 1433 is where programs connect to a Microsoft SQL Server database.

Servers on the internet have the "sa" password guessed without a pause. Once in, a feature called xp_cmdshell runs Windows commands, so a database login becomes control of the server. Several ransomware gangs start this way.

- Look for failed logins (event 18456) for sa, then one that worked.
- Look for sqlservr.exe starting cmd.exe or powershell.exe.
- Check who turned xp_cmdshell on, and whether linked servers lead further in.

Apps keep pools of connections open all day. They come from a few known servers, never from a workstation in another country.

## 1434 SQL Server Browser
on: windows, network
proto: udp
also: SQL Server Resolution Protocol, Microsoft SQL Server
attack: T1046, T1498.002
links: microsoft-sql-server
more: port-scanning-and-service-discovery
source: Microsoft, SQL Server Browser | https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/sql-server-browser-service-database-engine-and-ssas

UDP 1434 tells a client which databases a SQL Server has and which port each one uses.

It answers anyone, so it maps your databases for free and can be used to flood others. The Slammer worm crossed the world through this port in minutes in January 2003.

- Turn the Browser service off if every program already names its port.
- Block UDP 1434 between networks and at the edge.
- Look for one computer asking a whole range of addresses.

Database tools ask as soon as somebody opens the "browse for servers" box.

## 1521 Oracle database listener
on: network, linux, windows
also: Oracle Net, TNS listener
attack: T1110, T1213.006, T1190
links: oracle-net
more: brute-force-and-password-guessing, data-exfiltration
source: Oracle, configuring the listener | https://docs.oracle.com/en/database/oracle/oracle-database/19/netag/configuring-and-administering-oracle-net-listener.html
source: Nmap, oracle-sid-brute | https://nmap.org/nsedoc/scripts/oracle-sid-brute.html

The Oracle listener takes connections on 1521 and passes them to the right database.

These databases hold payroll, stock and customer records. Attackers guess the database name (SID), then try accounts that ship with a known password, such as SCOTT.

- Read listener.log for connections with many different SIDs from one address.
- Check that default accounts are locked.
- Allow 1521 only from the servers that need it.

Application servers hold hundreds of connections open. Reports at month end make it busier.

## 1645 RADIUS logins, old port
on: identity, network, linux, windows
proto: udp
also: RADIUS
attack: T1110, T1557
links: radius
more: brute-force-and-password-guessing
source: RFC 2865, RADIUS | https://www.rfc-editor.org/rfc/rfc2865

UDP 1645 is the first port RADIUS used for logins, before it moved to 1812. Many products still listen on both.

RADIUS decides who gets on to the VPN and the Wi-Fi. In 2024 the Blast-RADIUS flaw showed that someone on the path can turn a "no" into a "yes" when messages are not signed.

- Turn on Message-Authenticator on both ends, and refuse messages without it.
- Find out which device still uses the old port, because it is probably due an update.
- Use a long, different secret for each device.

Older Cisco equipment uses 1645 unless told otherwise.

## 1646 RADIUS accounting, old port
on: identity, network, linux, windows
proto: udp
also: RADIUS
attack: T1040
links: radius
source: RFC 2866, RADIUS accounting | https://www.rfc-editor.org/rfc/rfc2866

UDP 1646 is the old port for RADIUS accounting: who connected, from where, for how long and how much they moved.

There is no login here to steal, but the records give away names, addresses and working hours. They are also some of the best evidence you have after a break-in.

- Check that the records arrive and are kept for long enough.
- Use them to find sessions that overlap, or that last for days.
- Look for stop messages that never came, which can mean a device was cut off.

It follows the logins on 1645, so the two rise and fall together.

## 1701 L2TP
on: network, linux
proto: udp
also: Layer 2 Tunneling Protocol
attack: T1133, T1040
links: ike-ipsec
more: vpn-account-abuse
source: RFC 3193, securing L2TP with IPsec | https://www.rfc-editor.org/rfc/rfc3193

L2TP makes a tunnel for a VPN but does not encrypt it. IPsec is wrapped round it to do that.

If UDP 1701 answers by itself, traffic may be crossing without encryption. The logins behind it are often old, with one shared key for everybody.

- Check that 1701 is reachable only from inside the IPsec tunnel, never directly.
- Replace the shared key, because everyone who ever had a laptop knows it.
- Plan a move to IKEv2, WireGuard or OpenVPN.

Internet providers use L2TP between themselves to carry customers' lines.

## 1720 H.323 calls
on: network
also: H.225, video conferencing
attack: T1190, T1046
links: rtp-rtcp
more: sip-registration-abuse-and-toll-fraud
source: ITU-T H.323 | https://www.itu.int/rec/T-REC-H.323

Port 1720 rings a video conference unit or an old phone gateway.

Units with a public address get junk calls all night from people looking for a way to make free calls. Some answer by themselves, which puts a stranger in the meeting room.

- Turn off auto-answer on room systems.
- Read the gateway's call records for foreign or premium numbers.
- Put the units behind a gatekeeper instead of on the open internet.

Hospitals, courts and universities still run rooms full of H.323 units.

## 1723 PPTP
on: network, windows
also: Point-to-Point Tunneling Protocol
attack: T1133, T1040, T1110.002
more: vpn-account-abuse, brute-force-and-password-guessing
source: RFC 2637, PPTP | https://www.rfc-editor.org/rfc/rfc2637
source: Microsoft, MS-CHAP v2 weakness (2743314) | https://learn.microsoft.com/en-us/security-updates/securityadvisories/2012/2743314

PPTP is a VPN from the 1990s that came with Windows.

Its login method was broken in public in 2012: anyone who captures a login can recover it. An open 1723 tells people that the network behind it has not been looked at for years, which is why it is still scanned.

- Replace it. No setting makes PPTP safe.
- Until then, treat every password used on it as known.
- Look for the rest of that router's age: its software, its admin page and its other open ports.

Small offices and old routers keep it because it is easy to set up.

## 1812 RADIUS logins
on: identity, network, linux, windows
proto: udp
also: RADIUS
attack: T1110, T1557, T1556
links: radius
more: password-spraying, brute-force-and-password-guessing
source: RFC 2865, RADIUS | https://www.rfc-editor.org/rfc/rfc2865
source: Blast-RADIUS | https://www.blastradius.fail/

RADIUS answers one question: may this person or device come on to the network? VPNs, Wi-Fi and switches all ask it.

Whoever controls the answer controls the door. The Blast-RADIUS flaw of 2024 let someone in the middle forge an approval, because older messages are protected only by MD5.

- Require Message-Authenticator on every client and server, or move to RADIUS over TLS.
- Look for approvals that never appear in the server's own log.
- Look for many rejects from one VPN, which is password guessing.

Mornings are busy. A wrong password saved on a phone can fail hundreds of times a day.

## 1813 RADIUS accounting
on: identity, network, linux, windows
proto: udp
also: RADIUS
attack: T1040
links: radius
source: RFC 2866, RADIUS accounting | https://www.rfc-editor.org/rfc/rfc2866

UDP 1813 records each session on the VPN or Wi-Fi: when it started, when it ended and how much data moved.

False records can hide a session or blame somebody else. True ones tie an address to a person at a moment in time, which every investigation needs.

- Save them somewhere the VPN's administrators cannot edit.
- Look for two sessions for one person in different places.
- Look for a session that moved far more data than its owner usually does.

Updates arrive every few minutes for each person online, so a steady flow is expected.

## 1883 MQTT
on: network, ot, linux
attack: T1071.005, T1213, T0885
links: mqtt
more: c2-beaconing
source: OASIS, MQTT version 5.0 | https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html

MQTT passes small messages between sensors, apps and a central broker. Port 1883 has no encryption.

A broker with no password shows everything to anyone who subscribes to "#": doors, locations, meter readings. Some also let strangers publish, which can switch things on.

- Subscribe to # on your own broker without logging in. It should refuse.
- Look for new clients, and for messages on topics that control something.
- Move to 8883 with a login for each device.

Smart home hubs and factory sensors send small messages every few seconds.

## 1900 SSDP (UPnP)
on: network, windows
proto: udp
also: UPnP, Universal Plug and Play
attack: T1498.002, T1046, T1133
more: port-scanning-and-service-discovery
source: CISA, UDP-based amplification attacks | https://www.cisa.gov/news-events/alerts/2014/01/17/udp-based-amplification-attacks
source: UPnP device architecture | https://openconnectivity.org/developer/specifications/upnp-resources/upnp/

Televisions, consoles and routers use SSDP to find each other at home.

A router that answers it on the internet side gives a reply about 30 times bigger than the question, which is good for flooding others. The UPnP service behind it can also be asked to open ports, with no password.

- Check from outside that your router does not answer on UDP 1900.
- Look at the router's list of ports opened by UPnP, and question each one.
- Turn UPnP off on the router if no game or app needs it.

Inside a home it is constant: devices shout "I am here" every few minutes.

## 1911 Niagara Fox
on: ot, network
also: Tridium, Fox, building management
attack: T0883, T0888, T0886
more: brute-force-and-password-guessing
source: Nmap, fox-info | https://nmap.org/nsedoc/scripts/fox-info.html
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

Fox is how Tridium's Niagara software manages buildings: heating, lifts, doors and alarms.

It tells a stranger the station's name, version and often the building's address before any login. Someone who gets in controls the comfort and the doors of a whole site.

- Close it to the internet. Installers often open it so they can work from home.
- Move from 1911 to 4911, the encrypted version.
- Look for logins outside working hours, and for accounts called admin or tridium.

Head offices do poll many buildings through Fox, always from the same server.

## 1962 PCWorx (Phoenix Contact)
on: ot, network
also: PC WORX, Phoenix Contact ILC
attack: T0883, T0888, T0843
more: plc-logic-modification
source: Nmap, pcworx-info | https://nmap.org/nsedoc/scripts/pcworx-info.html
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

Port 1962 is how the PC Worx software programs Phoenix Contact controllers.

A single question returns the model, the software version and the build date with no login. On older controllers the same port accepts changes to the program.

- Check from outside that 1962 is closed, along with 41100, which does the same family of jobs.
- Look for any connection that is not from the engineering computer.
- Compare the running program with your saved copy.

It should be silent between maintenance visits.

## 2000 Cisco SCCP
on: network
also: Skinny, MikroTik bandwidth test
attack: T1046, T1040
links: sip
more: sip-registration-abuse-and-toll-fraud, port-scanning-and-service-discovery
source: IANA, cisco-sccp | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=sccp
source: MikroTik, services and ports | https://manual.mikrotik.com/docs/system-information-and-utilities/services

Cisco desk phones use port 2000 to talk to their call manager. MikroTik routers use the same number for a speed test server.

On a phone system it shows who is calling whom, in the clear. On a MikroTik router that answers from outside, it says "this is a MikroTik", and those are taken over in large numbers.

- See which of the two you have. The answers look nothing alike.
- On MikroTik, turn off the bandwidth test server.
- On Cisco, move phones to the encrypted port, 2443.

Every phone in an office keeps one connection open all day.

## 2049 NFS
on: linux, network
attack: T1135, T1039, T1021
links: nfs, rpcbind
more: data-exfiltration
source: RFC 7530, NFS version 4 | https://www.rfc-editor.org/rfc/rfc7530
source: exports(5), Linux manual | https://man7.org/linux/man-pages/man5/exports.5.html

NFS shares folders between Unix computers as if they were local.

The usual set-up trusts the other computer to say who the user is. Someone who can reach a share may simply claim to be the right user number. The option no_root_squash lets them be root.

- Run showmount -e against your servers, and look for shares open to everyone (*).
- Search /etc/exports for no_root_squash.
- Look for a mount from a computer that has never asked before.

Virtual machine hosts, clusters and home folders use it heavily and all day.

## 2078 Web Disk (cPanel)
on: web, linux
also: cPanel, WebDAV, 2077
attack: T1110.004, T1105, T1505.003
links: https-tls
more: credential-stuffing, web-shell
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

Web Disk lets a cPanel customer open their website's folder as if it were a drive. It uses 2078, and 2077 without encryption.

Whoever has the password can add any file to the site, and there is no page of buttons to slow a script down.

- Turn it off for customers who do not use it.
- Look for PHP files that arrived this way.
- Give each person their own Web Disk account, tied to one folder.

Web designers keep it open while they work, and save many small files.

## 2082 cPanel without encryption
on: web, linux
also: cPanel
attack: T1110.004, T1040, T1078
links: http
more: credential-stuffing, brute-force-and-password-guessing
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

Port 2082 is the cPanel web hosting page with no encryption. Its safe twin is 2083.

A login typed here can be read on the way. One hosting password opens the website, the mail and the database together, so leaked passwords are tried on it all day.

- Close 2082, or make it send people to 2083.
- Look for logins from places the owner has never been.
- Look for new files, cron jobs and mail accounts after a strange login.

Hosting customers still have it in old bookmarks.

## 2083 cPanel
on: web, linux
also: web hosting control panel, RADIUS over TLS, RadSec
attack: T1110.004, T1078, T1505.003
links: https-tls
more: credential-stuffing, web-shell
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/
source: RFC 6614, RADIUS over TLS | https://www.rfc-editor.org/rfc/rfc6614

Port 2083 is the cPanel login that people use to run their website and mail. RADIUS over TLS is the official owner of the number.

One account gives control of a site. Attackers use it to host phishing pages on a clean address, send spam, or add a web shell.

- Turn on two-factor login for every hosting account.
- Look for files changed through the file manager straight after a new login.
- Check 2087 as well, which is the host's own panel for every customer at once.

On a hosting provider's servers this is busy, with many people from many countries.

## 2086 Hosting manager without encryption
on: web, linux
also: WHM, cPanel, WebHost Manager
attack: T1040, T1110, T1078
links: http
more: brute-force-and-password-guessing
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

WHM is the page a hosting company uses to run a whole cPanel server. On 2086 it has no encryption.

The login is usually root. Read on the way, or guessed, it gives every customer's website and mail at once.

- Close 2086 at the firewall. The encrypted page is on 2087.
- Turn on the setting that sends insecure logins to the safe page.
- Look at the server's login log for root from a new address.

Nobody needs it. It is there for people with old links.

## 2087 Hosting manager (WHM)
on: web, linux
also: WHM, cPanel, WebHost Manager
attack: T1110, T1078, T1190
links: https-tls
more: brute-force-and-password-guessing, credential-stuffing
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

Port 2087 is WHM with encryption: the page that controls every site on a cPanel server.

One login here is worth hundreds of ordinary ones. Attackers who get in create a new reseller, or an API token, and come back later without the password.

- Allow it only from your own office or VPN.
- List the API tokens and resellers, and remove any you cannot explain.
- Require two-factor login for root.

Billing systems call it to open and close accounts, always from the same address.

## 2095 Webmail without encryption (cPanel)
on: web, linux
also: cPanel, webmail
attack: T1040, T1110.003, T1114.002
links: http
more: password-spraying
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

This is cPanel's webmail page with no encryption. The safe one is 2096.

Passwords and letters can be read by anyone on the same Wi-Fi. People also use one password for mail and for everything else.

- Send visitors to 2096 and close 2095.
- Look for mailboxes opened from two countries in an hour.
- Look for new forwarding rules, which outlive a password change.

A few long-standing customers may still have it bookmarked.

## 2096 Webmail (cPanel)
on: web, linux
also: cPanel, webmail
attack: T1110.003, T1114.002, T1078
links: https-tls
more: password-spraying, credential-stuffing
source: cPanel, configuring your firewall | https://docs.cpanel.net/knowledge-base/general-systems-administration/how-to-configure-your-firewall-for-cpanel-services/

Customers of a cPanel host read their mail in a browser on 2096.

A small firm's mailbox is a good place to wait for an invoice, then send the customer a copy with different bank details. Lists of leaked passwords are tried here first.

- Turn on two-factor login for mail users where the host offers it.
- Look for many mailboxes tried from one address.
- Look for filters that hide or forward messages about payments.

People sign in from home, work and phones, so one user may show several addresses.

## 2121 FTP, second port
on: network, linux
also: alternate FTP
attack: T1110, T1048.003, T1071.002
links: ftp
more: brute-force-and-password-guessing, data-exfiltration
source: RFC 959, File Transfer Protocol | https://www.rfc-editor.org/rfc/rfc959

Port 2121 is where FTP goes when 21 is taken or blocked. Phone apps that share files often pick it.

Programs without administrator rights cannot open 21, so an FTP server started by an intruder may well sit here. It is just as readable as FTP anywhere else.

- See which program is listening, and who started it.
- Try an anonymous login.
- Check whether it appeared at the same time as anything else strange.

Phones and storage boxes use it on home networks for sharing files.

## 2181 Apache ZooKeeper
on: network, linux, cloud
also: Apache ZooKeeper client, ZooKeeper, ZK
attack: T1213, T1046, T1190
links: apache-zookeeper, apache-kafka
more: secrets-manager-theft, port-scanning-and-service-discovery
source: ZooKeeper administrator's guide | https://zookeeper.apache.org/doc/r3.9.4/zookeeperAdmin.html

ZooKeeper keeps the shared settings for clusters such as Kafka, Hadoop and Solr. Programs connect to it on 2181.

By default anyone who connects can read the settings, and often change them. Those settings can hold passwords and say which server is in charge.

- Send "ruok" and "stat" from outside. No answer is the right answer.
- Look for a client address that is not part of the cluster.
- Turn on SASL logins and set permissions on the nodes.

Every member of the cluster keeps a connection open and sends a heartbeat every few seconds.

## 2222 EtherNet/IP and second SSH
on: ot, network, linux
proto: udp, tcp
also: EtherNet/IP, alternate SSH, implicit I/O
attack: T0885, T1110, T1021.004
links: ethernet-ip, ssh
more: ssh-abuse, brute-force-and-password-guessing, unauthorised-control-commands-and-safety-system-manipulation
source: ODVA, EtherNet/IP | https://www.odva.org/technology-standards/key-technologies/ethernet-ip/
source: CISA AA26-097A, attacks on PLCs | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a

Two things live here. In a factory, UDP 2222 carries live values between Rockwell controllers. Everywhere else, TCP 2222 is usually SSH moved off port 22.

Moving SSH hides nothing: scanners try 2222 straight after 22. In a plant, false traffic on UDP 2222 can upset a running process. CISA listed the port in its 2026 advisory on attacks against controllers.

- Decide which one you have. TCP with an SSH banner is not a controller.
- For SSH, treat it exactly like port 22: keys only, and read the login record.
- For controllers, check that UDP 2222 never leaves the plant network.

Containers, home servers and honeypots often put SSH here.

## 2223 SSH, third port
on: linux, network
also: alternate SSH, Rockwell CSP2
attack: T1110, T1021.004
links: ssh
more: ssh-abuse, brute-force-and-password-guessing
source: SANS Internet Storm Center, port 2223 | https://isc.sans.edu/data/port/2223
source: IANA, rockwell-csp2 | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=2223

Port 2223 is where people put SSH or Telnet when 22 and 2222 are both taken. Officially it belongs to an old Rockwell protocol.

It is on the lists that guessing tools work through, so an odd number gives no protection. It also turns up on test systems and containers that nobody meant to leave open.

- Read the banner to see what it is.
- Find out who mapped the port, often in a container's settings.
- Look for guessed logins, as you would on 22.

Honeypots listen here too, so a strange answer from an unknown address may be a trap.

## 2323 Telnet, second port
on: network, linux
also: alternate Telnet
attack: T1110.001, T1078.001
links: telnet
more: brute-force-and-password-guessing
source: SANS Internet Storm Center, port 2323 | https://isc.sans.edu/data/port/2323
source: CISA, the Mirai botnet | https://www.cisa.gov/news-events/alerts/2016/10/14/heightened-ddos-threat-posed-mirai-and-other-botnets

Port 2323 is Telnet on a second number, common on cameras, routers and TV boxes.

Mirai tried 23 most of the time and 2323 about once in ten, and its copies still do. If a device answers here, somebody will have tried its factory password within hours.

- Find the device and turn Telnet off, or change the password.
- Look for the same device scanning out on 23 and 2323.
- Check whether the router opened the port by itself.

There is no good reason to see it from the internet.

## 2375 Docker without a password
on: containers, linux
also: Docker Engine API
attack: T1610, T1611, T1496.001, T1190
links: docker-engine-api
more: container-runtime-socket-abuse, container-escape, cryptojacking
source: Docker, protect the daemon socket | https://docs.docker.com/engine/security/protect-access/

Port 2375 controls the Docker engine with no login and no encryption.

Anyone who reaches it owns the server. They start a container with the whole disc mounted, then write to it as root. Coin-mining gangs scan for this port all the time and are in within minutes.

- Check the daemon's settings for tcp://0.0.0.0:2375, and remove it.
- List containers and images you did not start.
- Look for high processor use, new cron jobs and new SSH keys on the host.

There is no safe public use. Even on 127.0.0.1, every program on the computer can use it.

## 2376 Docker with TLS
on: containers, linux
also: Docker Engine API
attack: T1610, T1552.004, T1611
links: docker-engine-api
more: container-runtime-socket-abuse, container-escape
source: Docker, protect the daemon socket | https://docs.docker.com/engine/security/protect-access/

Port 2376 controls the Docker engine over TLS, and the client must show a certificate.

The certificate is the key to the whole server. If it leaks from a laptop or a build system, it works like a root password. Set up without client checks, the port is no better than 2375.

- Connect without a certificate. It must refuse.
- Find every copy of key.pem, above all in build systems and backups.
- Look for containers started with --privileged, or with the host's disc mounted.

Build servers and management tools such as Portainer use it to reach their hosts.

## 2377 Docker Swarm management
on: network, containers, cloud, linux
also: Swarm mode, Docker orchestration, Docker Swarm
attack: T1610, T1613, T1552
links: docker-swarm
more: container-runtime-socket-abuse
source: Docker, getting started with swarm mode | https://docs.docker.com/engine/swarm/swarm-tutorial/

Docker computers that work as a swarm join and take orders through 2377 on the managers.

A computer needs a join token to get in. With a stolen manager token, an attacker adds their own machine and is given the swarm's secrets.

- Allow it only between members of the swarm.
- List the members, and look for one you did not add.
- Replace the join tokens after anybody leaves or a laptop is lost.

Workers keep one connection to a manager and talk all the time.

## 2379 etcd
on: containers, cloud
also: etcd client
attack: T1552.007, T1213, T1613
links: etcd, kubernetes-api
more: kubernetes-secrets-theft
source: etcd, security model | https://etcd.io/docs/latest/op-guide/security/
source: Kubernetes, ports and protocols | https://kubernetes.io/docs/reference/networking/ports-and-protocols/

Etcd is the database behind Kubernetes. Programs read and write it on 2379.

It holds the whole cluster: every secret, every token, every rule. Someone who can read it can sign in as anyone, and someone who can write to it skips every check that the Kubernetes API makes.

- Ask it for its version without a certificate. It should refuse.
- Check that only the API servers can reach it.
- Turn on encryption of secrets at rest, because a stolen backup is just as good as a login.

The API server talks to it constantly. Nothing else should.

## 2380 etcd members
on: containers, cloud
also: etcd peer, etcd
attack: T1565, T1552.007
links: etcd
more: kubernetes-secrets-theft
source: etcd, security model | https://etcd.io/docs/latest/op-guide/security/

Etcd servers copy data to each other on 2380 so that the cluster survives losing one.

A false member would receive the whole database. Blocking the port, or slowing it, can also stop a Kubernetes cluster from accepting any change.

- Require certificates between members, not only from clients.
- List the members with etcdctl member list, and check each one.
- Allow it only between those three or five addresses.

It is chatty by design: heartbeats go out ten times a second.

## 2404 IEC 60870-5-104
on: ot, network
also: IEC 104
attack: T1692.001, T0885, T0846, T0831
links: iec-60870-5-104
more: unauthorised-control-commands-and-safety-system-manipulation
source: ESET, Industroyer2 | https://www.welivesecurity.com/2022/04/12/industroyer2-industroyer-reloaded/
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

IEC 104 is how a power company's control room reads and works its substations, above all in Europe and Asia.

It has no login by itself. The Industroyer and Industroyer2 malware spoke it to open breakers in Ukraine. A valid command from the wrong place looks the same as a real one.

- Allow it only between the control room and the substations, by address.
- Look for commands (types 45 to 51) from a new source, or at an odd time.
- Look for one address that connects to many substations in turn.

Substations report readings every few seconds and answer a full check now and then.

## 2455 CODESYS 2
on: ot, network
also: CODESYS V2, WAGO
attack: T0883, T0843, T0889
more: plc-logic-modification, engineering-workstation-compromise
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: CISA AA22-103A, APT tools for industrial systems | https://www.cisa.gov/news-events/cybersecurity-advisories/aa22-103a

CODESYS is software that hundreds of makers use to program their controllers. Version 2 listens on 2455, often on WAGO units.

One toolkit works against many brands, which is why the PIPEDREAM malware included CODESYS. Older version 2 controllers accept a new program with no password, or a weak one.

- Find out which of your controllers have CODESYS inside. The label on the box will not say.
- Close 2455 at every boundary, and check 1200 as well.
- Set a password, then compare the running program with your copy.

Only an engineer loading or watching a program should connect.

## 2888 ZooKeeper followers
on: network, linux, cloud
also: Apache ZooKeeper quorum, ZooKeeper, ZK, Apache ZooKeeper
attack: T1565, T1213
links: apache-zookeeper
source: ZooKeeper administrator's guide | https://zookeeper.apache.org/doc/r3.9.4/zookeeperAdmin.html

ZooKeeper servers copy changes from their leader over 2888. Only the leader listens.

There is no login between members unless you turn one on. A false member could read every setting in the cluster, or feed it wrong ones.

- Allow it only between the three or five ZooKeeper servers.
- See which server listens. If it moves, there was an election, so ask why.
- Turn on quorum TLS or SASL.

A long-lived connection from each follower to the leader is all you should see.

## 3000 Web apps and Grafana
on: web, linux, containers
also: Grafana, Node.js, Gitea, development server
attack: T1190, T1552.001, T1083
links: http
more: path-traversal, authentication-bypass
source: Grafana, configure security | https://grafana.com/docs/grafana/latest/setup-grafana/configure-security/
source: NVD, CVE-2021-43798 | https://nvd.nist.gov/vuln/detail/CVE-2021-43798

Port 3000 is where many web tools start: Grafana dashboards, Gitea, and sites that a developer is still building.

Test sites have no login and often show their own errors and settings. Grafana holds the passwords of every database it draws from, and a 2021 flaw let anyone read files from its server.

- Open it from outside and see what a stranger gets.
- Check Grafana's version, and that admin/admin no longer works.
- Find development servers listening on 0.0.0.0, and tie them to 127.0.0.1.

On a developer's own computer it is open most of the working day.

## 3001 Web apps, next to 3000
on: web, linux, containers
also: Uptime Kuma, development server, alternate HTTP
attack: T1190, T1046
links: http
more: server-side-request-forgery
source: Uptime Kuma | https://github.com/louislam/uptime-kuma

When 3000 is taken, the next program gets 3001. Uptime Kuma, which watches whether websites are up, starts there.

A monitoring page lists your servers by name, inside ones included. Test sites here are often the unfinished half of a project, with no login on the part that serves data.

- Open it from outside and see what it shows without a login.
- If it is a status page, check which names the public can read.
- Stop test servers when the work is done.

A developer's computer may have several of these running at once.

## 3128 Web proxy (Squid)
on: web, network, linux
also: HTTP proxy, Squid
attack: T1090, T1190
links: http-proxy
more: server-side-request-forgery, port-scanning-and-service-discovery
source: Squid, access controls | https://wiki.squid-cache.org/SquidFaq/SquidAcl

Port 3128 is the Squid web proxy. It fetches pages for other computers and keeps copies.

An open proxy lets strangers browse as you, so their attacks carry your address. It may also fetch pages from inside your network for somebody outside.

- Ask it from outside to fetch a page. It should refuse.
- Read access.log for CONNECT requests to ports other than 443.
- Look for requests to 169.254.169.254 or to your internal addresses.

Offices and schools use proxies on purpose. Traffic should come from inside only.

## 3260 iSCSI
on: network, linux, windows
attack: T1039, T1485, T1486
links: iscsi
more: ransomware, wiper-and-destructive-malware
source: RFC 7143, iSCSI | https://www.rfc-editor.org/rfc/rfc7143

ISCSI gives a server a disc over the network. The disc itself sits in a storage unit somewhere else.

It hands over raw discs, below any file permissions. Someone who connects can copy or wipe a whole volume, and many units allow anyone who knows, or invents, the right name.

- Keep storage on its own network, away from computers.
- Turn on CHAP, and list which initiator names may connect.
- Look for a second initiator on a volume that should have one.

Virtual machine hosts move huge amounts of data on 3260 without a break.

## 3268 Global catalogue
on: identity, windows
also: Global Catalog, GC
attack: T1087.002, T1482, T1018
links: global-catalog, ldap
more: domain-trust-abuse, port-scanning-and-service-discovery
source: Microsoft, global catalog | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/planning-global-catalog-server-placement

The global catalogue is an LDAP directory that covers every domain in a company's forest at once.

It answers in one go what would otherwise take a question to each domain. That makes it the quick way for an attacker to find administrators and routes between domains.

- Look for a workstation asking broad questions here, such as every member of a group.
- Compare it with the servers you know use it, such as Exchange.
- Check it is closed from outside, as 389 should be.

Logging in and looking up colleagues in Outlook both use it.

## 3269 Global catalogue over TLS
on: identity, windows
also: Global Catalog, GC over TLS
attack: T1087.002, T1482
links: global-catalog, ldap
more: domain-trust-abuse
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements

Port 3269 is the global catalogue inside TLS.

The questions are the same as on 3268, but your sensors cannot read them. Use the domain controller's own logging to see what was asked.

- Turn on logging of expensive searches on the domain controller when you need detail.
- List the clients. It is usually a short list of servers.
- Check that the certificate is one you issued.

Appliances and cloud sync tools choose it because it is encrypted.

## 3283 Apple Remote Desktop
on: network
proto: udp, tcp
also: ARD, Net Assistant, ARMS
attack: T1498.002, T1021.005, T1219
links: vnc
more: brute-force-and-password-guessing
source: Apple, ports used by Apple products | https://support.apple.com/en-us/103229
source: NETSCOUT, a call to ARMS | https://www.netscout.com/blog/asert/call-arms-apple-remote-management-service-udp

Apple Remote Desktop lets an administrator watch and run many Macs. It reports on 3283 and shows the screen on 5900.

Since 2019 the UDP side has been used to flood others, with replies about 35 times larger than the question. An open one also shows a Mac that can be controlled from outside.

- Turn off Remote Management on Macs that do not need it.
- Block UDP 3283 at the edge.
- List who may control each Mac, and take out old administrators.

Schools and design studios use it all day on their own networks.

## 3299 SAProuter
on: network, windows, linux
also: SAP router
attack: T1090, T1190, T1133
more: port-scanning-and-service-discovery
source: SAP, SAProuter | https://support.sap.com/en/tools/connectivity-tools/saprouter.html
source: CISA AA19-122A, exploits for unsecure SAP systems | https://www.cisa.gov/news-events/cybersecurity-advisories/aa19-122a

SAProuter is a gate for connections to a company's SAP system. SAP's own support uses it to get in.

If its route table is too open, it will pass a stranger to any computer inside, not only to SAP. It was built to be a tunnel.

- Read saprouttab, and look for lines that permit everything (P * * *).
- Allow 3299 only from SAP's address.
- Check the version, because old ones have known flaws.

A support session with SAP opens it for a few hours. It should match a ticket.

## 3306 MySQL and MariaDB
on: linux, network
also: MySQL/MariaDB
attack: T1110, T1213.006, T1485
links: mysql-mariadb
more: brute-force-and-password-guessing, sql-injection, data-exfiltration
source: MySQL, security guidelines | https://dev.mysql.com/doc/refman/8.4/en/security-guidelines.html

Port 3306 is where programs connect to a MySQL or MariaDB database.

Open servers have root and common names guessed all day. Gangs then copy or simply delete the tables, and leave a table asking for payment.

- Check bind-address. For a website on the same server it should be 127.0.0.1.
- Look for users allowed from any host (%), and for ones with no password.
- Look for a table with a name like README or WARNING that you did not make.

Web servers open and close connections here thousands of times an hour.

## 3389 Remote desktop (RDP)
on: windows, network
proto: tcp, udp
also: RDP, Remote Desktop
attack: T1021.001, T1110, T1133, T1078
links: rdp
more: rdp-abuse-and-session-hijacking, password-spraying, ransomware
source: Microsoft, Remote Desktop Services | https://learn.microsoft.com/en-us/windows-server/remote/remote-desktop-services/welcome-to-rds
source: CISA, StopRansomware guide | https://www.cisa.gov/stopransomware/ransomware-guide

RDP shows you the desktop of another Windows computer and lets you use it.

It is one of the most common ways ransomware starts. Gangs guess passwords or buy them, sign in like a member of staff, turn off the antivirus and work from there.

- Look for logins of type 10 (event 4624) from addresses outside, then what ran next.
- Look for hundreds of failed logins (4625), or one password tried on many accounts.
- Put it behind a VPN or gateway with a second check. Never leave it open.

Administrators and support staff use it daily. A server that starts sessions to other servers at night is worth a question.

## 3478 STUN and TURN
on: network, linux
proto: udp, tcp
also: STUN, TURN, WebRTC
attack: T1090, T1572
links: rtp-rtcp
more: c2-beaconing
source: RFC 8489, STUN | https://www.rfc-editor.org/rfc/rfc8489
source: RFC 8656, TURN | https://www.rfc-editor.org/rfc/rfc8656

STUN tells a program what its public address is, so that a video call can connect. TURN passes the call on when it cannot.

A TURN server that trusts anyone becomes a tunnel, even into the network it sits on. Some malware also asks a STUN server for its address, just as a video app would.

- If you run a TURN server, require short-lived logins and block it from reaching internal addresses.
- Look for a server, not a person's computer, that uses STUN.
- Look for programs you do not know asking public STUN servers.

Teams, Zoom, Meet, games and browsers all use it on every call.

## 3671 KNX building control
on: ot, network
proto: udp
also: KNXnet/IP, EIB
attack: T0883, T1692.001, T0814
more: unauthorised-control-commands-and-safety-system-manipulation
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: KNX, secure installation | https://www.knx.org/knx-en/for-professionals/benefits/knx-secure/

KNX runs lights, blinds and heating in buildings, mostly in Europe. UDP 3671 joins it to the network.

Classic KNX has no login. Since 2021, attackers have found open gateways and set a password on every light switch, locking the owners out of their own building.

- Close it to the internet. Installers sometimes forward it for their own use.
- Set the BCU key yourself, and write it down.
- Use KNX Secure for anything new.

Visual panels and phone apps in the building poll it constantly.

## 3702 WS-Discovery
on: network, windows
proto: udp
also: WSD, ONVIF
attack: T1498.002, T1046
more: port-scanning-and-service-discovery
source: OASIS, WS-Discovery | https://docs.oasis-open.org/ws-dd/discovery/1.1/os/wsdd-discovery-1.1-spec-os.html
source: CISA, UDP-based amplification attacks | https://www.cisa.gov/news-events/alerts/2014/01/17/udp-based-amplification-attacks

WS-Discovery helps Windows find printers and helps recorders find cameras on the same network.

It should never answer the internet, but hundreds of thousands of cameras do. Since 2019 they have been used to send very large floods at others.

- Check from outside that UDP 3702 is closed.
- Look for large replies leaving it towards one address.
- Find the device, usually a camera or recorder, and take it off the public address.

On an office network, Windows computers ask on 3702 whenever they look for a printer.

## 3888 ZooKeeper elections
on: network, linux, cloud
also: Apache ZooKeeper leader election, ZooKeeper, ZK, Apache ZooKeeper
attack: T1499
links: apache-zookeeper
source: ZooKeeper administrator's guide | https://zookeeper.apache.org/doc/r3.9.4/zookeeperAdmin.html

ZooKeeper servers use 3888 to vote for a new leader when the old one goes away.

Block or disturb it and the cluster cannot choose. Everything that leans on it, such as Kafka, may stop with it.

- Allow it only between the ZooKeeper servers.
- Count elections. More than a few a month means trouble with the network or the discs.
- Check nothing else is listening on it.

It is quiet most of the time and busy for a second or two when a server restarts.

## 4000 Emerson ROC controllers
on: ot, network
also: ROC Plus, FloBoss, remote operations controller
attack: T0883, T0801, T0836
more: unauthorised-control-commands-and-safety-system-manipulation
source: Emerson, ROC800 pass through guide | https://www.emerson.com/documents/automation/pass-through-program-roc800-en-586760.pdf
source: CISA, Emerson ROC800 advisory | https://www.cisa.gov/news-events/ics-advisories/icsa-13-259-01a

Emerson's ROC and FloBoss units measure oil and gas at well sites. Their software reaches them on port 4000. Games and test web servers use the number too.

The protocol was made for private radio links and trusts whoever is calling. A changed setting can alter what is measured, which is also what gets paid for.

- Check whether the thing on 4000 is a flow computer or just a web app.
- For a flow computer, check the cellular modem in front of it first.
- Set operator logins on the unit and read its event log for changes.

A control centre polls each site every few minutes from one address.

## 4222 NATS
on: network, cloud, linux
also: NATS client, NATS messaging, NATS server
attack: T1213, T1071
links: nats
source: NATS, securing NATS | https://docs.nats.io/nats-concepts/security

NATS passes messages between the parts of a cloud application. Programs connect to it on 4222.

Out of the box it asks for no login. Anyone who connects can subscribe to ">" and read every message in the system, or send false ones.

- Connect without a login and subscribe to >. It should refuse.
- Check port 8222 too, because its monitoring page lists every client.
- Give each program its own account and only the subjects it needs.

Services hold one connection each and trade many small messages.

## 4369 Erlang port mapper
on: linux, network
also: epmd, Erlang, RabbitMQ
attack: T1046, T1059, T1210
links: amqp-rabbitmq
more: port-scanning-and-service-discovery
source: Erlang, epmd | https://www.erlang.org/doc/apps/erts/epmd_cmd.html
source: Nmap, epmd-info | https://nmap.org/nsedoc/scripts/epmd-info.html

The Erlang port mapper says which port each Erlang program is using. RabbitMQ and CouchDB both bring it along.

The programs it points to are guarded by one shared "cookie". Anyone with that cookie can run commands. CouchDB once shipped with a cookie everyone knew.

- Close it to everything outside the cluster, along with 25672.
- Check that the cookie is long, random and not the one from a guide.
- Look for beam.smp starting a shell.

Members of a RabbitMQ cluster ask it whenever one restarts.

## 4433 Test HTTPS servers
on: web, linux
also: OpenSSL s_server, alternate HTTPS, QUIC tests
attack: T1573, T1571
links: https-tls
more: c2-beaconing
source: OpenSSL, s_server | https://docs.openssl.org/master/man1/openssl-s_server/

The OpenSSL test server listens on 4433 unless told otherwise. Several tools copied the habit.

One command makes an encrypted listener with a home-made certificate, and that is handy for an attacker too. An encrypted shell needs nothing more than a program that most Linux servers already have.

- Look for openssl s_server or s_client in the process list.
- Read the certificate. A test one was often made minutes before.
- On a server that is not for testing, close it.

People testing certificates or HTTP/3 leave it running by mistake.

## 4443 HTTPS, second port
on: web, network, linux
also: alternate HTTPS, admin page
attack: T1190, T1133
links: https-tls
more: vpn-account-abuse, authentication-bypass
source: CISA, known exploited vulnerabilities | https://www.cisa.gov/known-exploited-vulnerabilities-catalog
source: SANS Internet Storm Center, port 4443 | https://isc.sans.edu/data/port/4443

Port 4443 is a common second home for a secure web page, often the admin page of a firewall, a VPN or a mail gateway.

Scanners look here because those pages are worth more than an ordinary site. When a flaw in such a product is announced, 443 and 4443 are tried within hours.

- Find the product and its version, and see whether it is on CISA's exploited list.
- Allow the admin page only from your own addresses.
- Look for new admin accounts and changed settings.

Containers and test sites also use it to avoid needing root for 443.

## 4444 Metasploit's usual port
on: windows, linux, network
also: Metasploit, Meterpreter, reverse shell, Selenium Grid
attack: T1571, T1059, T1095
more: c2-beaconing, process-injection
source: Metasploit documentation, reverse shells | https://docs.metasploit.com/docs/using-metasploit/basics/how-to-use-a-reverse-shell-in-metasploit.html
source: Selenium Grid | https://www.selenium.dev/documentation/grid/

Port 4444 is what Metasploit, a tool for testing and for break-ins, uses for its shells unless told otherwise.

Careful attackers change it, so this catches beginners, students and rushed ones. It is still worth an alert, because so little else uses it between ordinary computers.

- Find the program with the connection, and what started it.
- Look at the other end. A home or hosting address is worse than a colleague's test machine.
- Isolate the computer first, then ask questions.

Selenium Grid, a tool for testing websites, uses 4444 too. So do security labs and training courses.

## 4500 IPsec behind NAT
on: network, linux
proto: udp
also: IKE/IPsec, NAT-T
attack: T1133, T1572
links: ike-ipsec
more: vpn-account-abuse
source: RFC 3948, UDP encapsulation of IPsec | https://www.rfc-editor.org/rfc/rfc3948

UDP 4500 carries an IPsec VPN when a home or office router stands in the way. It starts on 500 and moves here.

The tunnel's contents are hidden, so what counts is who is at each end. A tunnel you did not set up is a private road into the network.

- Match each tunnel to a partner or a person.
- Look for heavy traffic at times when that person is not working.
- Keep the gateway's software up to date, as you would for 500.

Phones making calls over Wi-Fi keep a tunnel to the mobile company open all day.

## 4567 Galera clusters and test sites
on: linux, web, network
proto: tcp, udp
also: MariaDB Galera, Sinatra, Percona XtraDB
attack: T1213.006, T1565.001, T1046
links: mysql-mariadb
more: data-exfiltration
source: MariaDB, Galera cluster guide | https://mariadb.com/docs/galera-cluster/galera-cluster-quickstart-guides/mariadb-galera-cluster-guide
source: SANS Internet Storm Center, port 4567 | https://isc.sans.edu/data/port/4567

MariaDB servers in a Galera cluster copy every change to each other over 4567. Small Ruby sites built with Sinatra use it too.

A stranger who is let into the cluster receives a full copy of the database, and can write to it. Encryption between members is off until you turn it on.

- Allow it only between the database servers.
- Count the cluster's members (wsrep_cluster_size) and compare with your own list.
- Turn on TLS for replication.

The members talk without a pause. A new member brings a burst while it copies everything.

## 4786 Cisco Smart Install
on: network
also: SMI, vstack
attack: T1602.002, T1190, T1542
more: on-path-attack, supply-chain-compromise
source: Cisco, Smart Install flaw CVE-2018-0171 | https://sec.cloudapps.cisco.com/security/center/content/CiscoSecurityAdvisory/cisco-sa-20180328-smi2
source: FBI, Russian state actors target networking devices | https://www.ic3.gov/PSA/2025/PSA250820

Smart Install sets up new Cisco switches with nobody there. The switch listens on 4786 and has no login.

A stranger can ask for the switch's configuration, change it, or crash it. The FBI warned in August 2025 that Russia's FSB was still using this old feature to collect configurations from thousands of devices.

- Type "show vstack config" on every switch. Then type "no vstack".
- Look for TFTP leaving a switch, which is how the stolen file travels.
- If it was open to the internet, treat every password in that configuration as known.

It is needed only while a new switch is being installed.

## 4789 VXLAN
on: network, containers, cloud, linux
proto: udp
also: VXLAN and Docker overlay traffic, Docker Swarm, overlay network, Swarm mode, Docker orchestration
attack: T1599, T1040, T1557
links: docker-swarm
more: vlan-hopping, on-path-attack
source: RFC 7348, VXLAN | https://www.rfc-editor.org/rfc/rfc7348

VXLAN carries one network inside another. Clouds, Kubernetes and Docker Swarm use it to join containers on different computers.

It has no login and no encryption. Someone who can send to UDP 4789 may be able to drop packets straight into a private network, past the firewall that guards it.

- Accept it only from the other hosts in the cluster.
- Check it is closed at the edge. It should never cross the internet bare.
- Turn on encryption for the overlay if it crosses a network you do not control.

Between cluster hosts it carries nearly everything, so it is always busy.

## 4840 OPC UA
on: ot, network, windows
also: OPC Unified Architecture
attack: T0883, T0885, T0801, T0836
links: opc-ua
more: engineering-workstation-compromise, unauthorised-control-commands-and-safety-system-manipulation
source: OPC Foundation, UA security model | https://reference.opcfoundation.org/Core/Part2/v105/docs/
source: Unit 42, CyberAv3ngers | https://unit42.paloaltonetworks.com/cyberav3ngers-ics-attacks/

OPC UA lets machines from different makers share live values, in the same words, on 4840.

It can be secure, but many servers are left on "None" with guests allowed. PIPEDREAM had a module for it, and Unit 42 saw a group add OPC UA to its own workstation in March 2026.

- List the server's endpoints, and remove the one with security mode None.
- Turn off anonymous access.
- Look for a client that browses the whole list of tags instead of reading a few.

Historians and screens read the same tags every second.

## 4899 Radmin
on: windows, network
also: Famatech Remote Administrator
attack: T1219, T1110, T1133
more: brute-force-and-password-guessing
source: Radmin, remote control software | https://www.radmin.com/
source: IANA, radmin-port | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=4899

Radmin lets somebody control a Windows computer from far away.

It is a real product that attackers also like, because antivirus often leaves it alone. Old versions had weak passwords, and scanners still look for them.

- Ask who installed it. If nobody knows, treat it as a break-in.
- Look for r_server.exe or rserver3.exe running as a service.
- Allow it only from the support team's addresses.

Small support firms use it for their customers. They should be able to name each computer.

## 4911 Niagara Fox over TLS
on: ot, network
also: Foxs, Tridium
attack: T0883, T0886, T0888
more: brute-force-and-password-guessing
source: Tridium, Niagara 4 hardening guide | https://www.tridium.com/content/dam/tridium/en/documents/document-lists/Niagara4-Hardening-Guide-2023.pdf
source: Nmap, fox-info | https://nmap.org/nsedoc/scripts/fox-info.html

Port 4911 is Niagara Fox with encryption, used to manage buildings.

Encryption hides the password but not the station. A page open to the world still gets passwords guessed, and Niagara has had serious flaws of its own.

- Put it behind a VPN, even though it is encrypted.
- Check the Niagara version against the maker's notices.
- Use an account for each person, so the log says who did what.

One supervisor station talking to many buildings is the normal shape.

## 5000 Web apps and Docker registry
on: network, containers, cloud, linux
also: Docker Registry, OCI registry, container registry, Synology DSM, Flask, UPnP, AirPlay, distribution registry
attack: T1525, T1552.001, T1190
links: docker-registry
more: exposed-container-registries, poisoned-container-images
source: Distribution, deploying a registry | https://distribution.github.io/distribution/about/deploying/
source: Synology, ports used by DSM | https://kb.synology.com/en-global/DSM/tutorial/What_network_ports_are_used_by_Synology_services

Many things start on 5000: a private Docker registry, Synology storage boxes, Python test sites, and AirPlay on Macs.

An open registry gives away your software and the passwords left inside it. If it takes uploads, an attacker can swap an image that your servers will then run.

- Ask for /v2/_catalog. If a list comes back with no login, close it.
- For a Synology box, check the version, and turn off access from outside.
- Look for images pushed at an odd time or by an unknown name.

Macs open 5000 for AirPlay Receiver, which surprises many developers.

## 5001 Synology and speed tests
on: network, web, linux
proto: tcp, udp
also: Synology DSM, iperf, alternate HTTPS
attack: T1190, T1110, T1486
links: https-tls
more: ransomware, brute-force-and-password-guessing
source: Synology, ports used by DSM | https://kb.synology.com/en-global/DSM/tutorial/What_network_ports_are_used_by_Synology_services

Port 5001 is the secure login page of a Synology storage box. The iperf speed test uses the same number.

A storage box holds the family photos or the firm's backups, which makes it a fine target for ransom. Guessing attacks on these boxes come in waves.

- Take it off the internet and use a VPN to reach it.
- Turn off the account called admin, and turn on two-factor login.
- Keep one backup that the box itself cannot delete.

At home and in small offices it is an everyday page. iperf runs only while somebody tests a link.

## 5006-5007 Mitsubishi MELSEC
on: ot, network
proto: udp, tcp
also: MELSEC-Q, MELSOFT, iQ-R
attack: T0883, T0888, T0843, T0816
more: plc-logic-modification, engineering-workstation-compromise
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: Mitsubishi Electric, MELSEC iQ-R manual, port numbers | https://www.manualslib.com/manual/2557459/Mitsubishi-Electric-Melsec-Iq-R-Series.html?page=133

Mitsubishi's engineering software reaches MELSEC controllers on UDP 5006 and TCP 5007.

These controllers run car plants and packaging lines. The protocol tells a stranger the model, and on many units can stop the controller or change its program.

- Check from outside that both are closed.
- Set the remote password and the IP filter on the Ethernet module.
- Look for a stop or a program change with no work order.

Outside maintenance it should be quiet. Operator screens usually use other ports.

## 5060 SIP phone calls
on: network, linux
proto: udp, tcp
also: SIP, VoIP
attack: T1110, T1496, T1046
links: sip, rtp-rtcp
more: sip-registration-abuse-and-toll-fraud, brute-force-and-password-guessing
source: RFC 3261, SIP | https://www.rfc-editor.org/rfc/rfc3261

SIP sets up phone calls over the internet. Phones sign in to an exchange on 5060 and tell it whom to ring.

A guessed extension password lets thieves ring premium numbers they own, often at a weekend, and you get the bill. Scanners such as SIPVicious try extensions all day long.

- Look for many REGISTER attempts with different extension numbers.
- Block countries you never call, and set a daily limit on spending.
- Read Saturday night's call records on Monday.

Phones sign in again every few minutes to keep their place.

## 5061 SIP over TLS
on: network, linux
also: SIPS, encrypted VoIP, SIP
attack: T1110, T1496
links: sip
more: sip-registration-abuse-and-toll-fraud
source: RFC 3261, SIP | https://www.rfc-editor.org/rfc/rfc3261

Port 5061 is SIP with the call set-up encrypted. The sound itself may still not be.

It hides who is calling whom from people on the path. It does not stop a stolen password or a guessed extension.

- Check that the voice is encrypted too (SRTP).
- Use certificates between exchanges, and refuse unknown ones.
- Watch the call records, as on 5060.

Microsoft Teams calling and many phone providers use 5061 between known servers.

## 5094 HART-IP
on: ot, network
proto: udp, tcp
also: HART, FieldComm
attack: T0883, T0888, T0836
more: unauthorised-control-commands-and-safety-system-manipulation
source: IANA, hart-ip | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=hart-ip
source: Nmap, hartip-info | https://nmap.org/nsedoc/scripts/hartip-info.html

HART-IP reads and sets instruments such as pressure and flow transmitters over a network.

A transmitter told to use the wrong range still reports, only wrongly, and the control system believes it. That is harder to notice than a machine that stops.

- Allow it only from the instrument management server.
- Turn on write protection on the transmitters, with the switch if there is one.
- Look for changes of range or units with no work order.

Asset management software walks round every instrument on a timetable.

## 5222 XMPP chat
on: network, linux
also: Jabber, XMPP, Openfire, push messages
attack: T1071, T1110, T1040
more: c2-beaconing, brute-force-and-password-guessing
source: RFC 6120, XMPP core | https://www.rfc-editor.org/rfc/rfc6120

XMPP, once called Jabber, carries chat and small messages. Programs connect to their server on 5222.

Criminals have long run their own Jabber servers to talk business. Malware may use one as well, since a chat connection that stays open looks quite ordinary.

- Find the program that opened the connection, and the server's name.
- If you run a server, require encryption and turn off open sign-up.
- Look for a server, not a person, that connects out on 5222.

Phones, games and some office chat systems keep one connection open all day.

## 5351 Router port opening (NAT-PMP)
on: network
proto: udp
also: NAT-PMP, PCP, port forwarding
attack: T1090, T1498.002, T1557
more: on-path-attack
source: RFC 6886, NAT-PMP | https://www.rfc-editor.org/rfc/rfc6886
source: Rapid7, NAT-PMP flaws | https://www.rapid7.com/blog/post/2014/10/21/r7-2014-17-nat-pmp-implementation-and-configuration-vulnerabilities/

NAT-PMP lets a program at home ask the router to open a port for it. The router listens on UDP 5351.

It should listen only to the inside. In 2014 researchers found more than a million routers that took these requests from the internet, so a stranger could redirect their traffic.

- Test UDP 5351 from outside. A reply is a fault.
- List the ports the router has opened, and who asked for them.
- Turn it off if nobody plays games or shares files.

Apple devices, consoles and file-sharing programs ask for it on a home network.

## 5353 mDNS
on: network, linux, windows
proto: udp
also: Bonjour, Avahi, ZeroConf
attack: T1557.001, T1046, T1498.002
links: mdns
more: llmnr-nbt-ns-poisoning, port-scanning-and-service-discovery
source: RFC 6762, Multicast DNS | https://www.rfc-editor.org/rfc/rfc6762

Devices use mDNS to find printers, speakers and televisions nearby with no server.

It says a lot about you: names, models and often the owner's first name. Newer Windows uses it as well, so tools such as Responder answer it to collect password hashes.

- Block it between networks, and from guest Wi-Fi to the office.
- Look for one computer that answers for names that are not its own.
- Check that UDP 5353 does not answer from outside.

Every Apple device, Chromecast and network printer chatters on it all day.

## 5355 LLMNR
on: network, windows
proto: udp
also: Link-Local Multicast Name Resolution
attack: T1557.001
links: llmnr
more: llmnr-nbt-ns-poisoning, ntlm-relay
source: RFC 4795, LLMNR | https://www.rfc-editor.org/rfc/rfc4795

When DNS does not know a name, Windows shouts the question to everybody nearby on UDP 5355.

Anyone may answer. Responder says "that is me", the computer tries to sign in, and the attacker has a hash to crack or pass on. It works on most networks on the first day.

- Turn LLMNR off by policy. Very little breaks.
- Ask for a made-up name, and see whether anything answers.
- Look for one address that answers for many names.

The questions appear whenever somebody mistypes a server's name.

## 5357 Windows device discovery
on: windows, network
also: WSDAPI, Web Services for Devices
attack: T1046, T1210
links: http
more: port-scanning-and-service-discovery
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements

Windows listens on 5357 so that printers and other computers can tell it about themselves. It works with UDP 3702.

On its own it gives little away. It does say "this is Windows with network discovery on", which is what a scan of an office wants to know.

- Check that the network is set to Public on laptops, which closes it.
- Look for it on servers, where discovery should be off.
- See whether anything but System is listening. It should be System.

Every Windows computer on a "private" network has it open.

## 5432 PostgreSQL
on: linux, network
attack: T1110, T1213.006, T1059
links: postgresql
more: brute-force-and-password-guessing, sql-injection, cryptojacking
source: PostgreSQL, pg_hba.conf | https://www.postgresql.org/docs/current/auth-pg-hba-conf.html
source: PostgreSQL, COPY | https://www.postgresql.org/docs/current/sql-copy.html

Port 5432 is where programs connect to a PostgreSQL database.

A superuser can run commands on the server with COPY ... FROM PROGRAM, so a guessed password for "postgres" is enough to take it over. Coin miners do this automatically.

- Read pg_hba.conf for "trust", and for 0.0.0.0/0.
- Look for the postgres process starting sh, curl or wget.
- Look for new superusers and for functions nobody wrote.

Web apps hold a pool of steady connections open. Backups at night read everything.

## 5555 Android debugging
on: network, linux
also: ADB, Android Debug Bridge
attack: T1190, T1059, T1496.001
more: cryptojacking, port-scanning-and-service-discovery
source: Android, Android Debug Bridge | https://developer.android.com/tools/adb
source: SANS Internet Storm Center, port 5555 | https://isc.sans.edu/data/port/5555

Android's debugging tool can listen on 5555, so a developer can control a device without a cable.

Cheap TV boxes and some phones ship with it on and with no check. Anyone who connects gets a command line. Botnets that mine coins or send floods have spread this way since 2018.

- Look for TV boxes, screens and kiosks that answer on 5555.
- Turn off "ADB over network" in the developer settings.
- If the box is a no-name one, replace it. Some come infected from the factory.

Developers use it on their own desk. Some HP and backup software also uses 5555.

## 5601 Kibana
on: web, linux, cloud
also: Elastic Kibana, OpenSearch Dashboards
attack: T1190, T1213, T1530
links: elasticsearch
more: data-exfiltration
source: Elastic, Kibana security | https://www.elastic.co/docs/deploy-manage/security

Kibana is the web page that searches and draws what is stored in Elasticsearch.

Old versions had no login. Whoever opens the page reads your logs, which hold names, addresses and sometimes passwords. Flaws in Kibana itself have also given control of the server.

- Open it from outside. It should ask for a login, or not answer.
- Check Elasticsearch on 9200 as well, because the pair often go wrong together.
- Look for saved searches and exports that nobody recognises.

Security and support teams keep it open all day from the office.

## 5666 Nagios remote checks (NRPE)
on: linux, windows, network
also: NRPE, Nagios
attack: T1059, T1210
more: living-off-the-land-binaries
source: Nagios, NRPE | https://github.com/NagiosEnterprises/nrpe

NRPE lets a Nagios server run small checks on another computer, such as "how full is the disc?".

If it accepts arguments from anyone, a check can be bent into any command. It also runs on nearly every server in the company, so it is a handy way across.

- Read allowed_hosts in nrpe.cfg. It should name only the monitoring server.
- Check that dont_blame_nrpe is 0.
- Look for the nrpe user starting a shell.

One monitoring server asks every few minutes, like a clock.

## 5671 RabbitMQ over TLS
on: network, linux
also: AMQP/RabbitMQ, AMQPS
attack: T1213, T1078
links: amqp-rabbitmq
source: RabbitMQ, TLS support | https://www.rabbitmq.com/docs/ssl

Port 5671 carries RabbitMQ's messages inside TLS. Programs use the queue to pass work to each other.

The messages can hold orders, names and card details. Encryption protects them on the way, but anyone with a login can still read or add to a queue.

- Check that clients verify the server's certificate.
- Give each program its own user and only its own queues.
- Look for a new consumer on an important queue.

Workers keep one connection open and wait for messages.

## 5672 RabbitMQ
on: network, linux
also: AMQP/RabbitMQ, AMQP
attack: T1213, T1078.001, T1565
links: amqp-rabbitmq
more: brute-force-and-password-guessing
source: RabbitMQ, access control | https://www.rabbitmq.com/docs/access-control

RabbitMQ is a queue. One program leaves a message on 5672, and another picks it up later.

There is no encryption here. The guest/guest login works only on the same computer by default, but many guides turn that off. A false message can make a program do something it should not.

- Try guest/guest from another computer. It should fail.
- Look for queues that suddenly grow, or that somebody else is reading.
- Move to 5671 if messages cross a network you share.

A busy shop or bank passes thousands of messages a second.

## 5683 CoAP
on: network, ot, linux
proto: udp
also: Constrained Application Protocol
attack: T1498.002, T1046
more: port-scanning-and-service-discovery
source: RFC 7252, CoAP | https://www.rfc-editor.org/rfc/rfc7252

CoAP is a small web-like protocol for sensors and other tiny devices.

It runs over UDP and often with no login, so it can be used to flood others. A question to /.well-known/core lists everything the device will do.

- Ask your own devices for /.well-known/core from outside. None should answer.
- Look for large replies leaving UDP 5683.
- Prefer 5684, which adds encryption.

Smart meters, street lights and some phone networks use it between known addresses.

## 5800 VNC in a browser
on: network, web, linux
also: VNC over HTTP
attack: T1021.005, T1110
links: vnc
more: brute-force-and-password-guessing
source: RealVNC, ports used by VNC | https://help.realvnc.com/hc/en-us/articles/360002253198

Some VNC programs show the remote screen in a web page on 5800, next to the usual 5900.

It gives a login page to anyone with a browser. Old versions sent it with no encryption and allowed eight letters of password at most.

- Check 5900 at the same time. If one is open, so is the other.
- Turn off the web viewer, which few people use now.
- Look for logins from outside the office.

Containers that offer a desktop in a browser use 5800 on purpose, usually behind a proxy.

## 5900 VNC
on: network, linux, windows
attack: T1021.005, T1110, T1133
links: vnc
more: brute-force-and-password-guessing
source: RFC 6143, the RFB protocol | https://www.rfc-editor.org/rfc/rfc6143

VNC shows and controls the screen of another computer. Port 5900 is the first screen, 5901 the second, and so on.

Many have no password, or one that is cut off after eight letters. Scanners take pictures of open screens, and some of those screens run pumps and power systems.

- Connect from outside with no password. Nothing should answer.
- Look for VNC on operator screens in a plant, and take it off the internet first.
- Look for winvnc.exe or x11vnc that nobody installed.

Support staff, Macs and test labs use it inside a network.

## 5901 VNC, second screen
on: linux, network
also: VNC, TigerVNC, display 1
attack: T1021.005, T1110, T1133
links: vnc
more: brute-force-and-password-guessing
source: RFC 6143, the RFB protocol | https://www.rfc-editor.org/rfc/rfc6143

On Linux, 5900 is the real screen. The first virtual one is 5901, so that is where most Linux VNC servers are.

People follow a guide to put a desktop on a cloud server and leave it open. The password is cut to eight letters, and nothing slows down the guessing.

- Start the server with -localhost, and reach it through an SSH tunnel.
- Look for Xvnc or Xtigervnc on servers that should have no desktop.
- Check 5902 and upwards as well. Each user gets the next number.

Universities and design teams use it inside for shared Linux computers.

## 5938 TeamViewer
on: windows, linux, network
also: remote support
attack: T1219, T1133
more: phishing
source: TeamViewer, ports used by TeamViewer | https://www.teamviewer.com/en/global/support/knowledge-base/teamviewer-remote/troubleshooting/ports-used-by-teamviewer/

TeamViewer lets somebody see and use a computer from anywhere. It calls out on 5938, or on 443 if that is blocked.

Phone scammers talk people into installing it. Attackers who have already got in use it to stay, because it looks like support. A shared, never-changed password is all it takes.

- List the computers that have it, and who asked for it.
- Read the incoming connections log for each one, which names the caller.
- Allow one remote support tool in the company, and block the rest.

If your support company uses it, connections should match their tickets.

## 5984 CouchDB
on: linux, web
also: Apache CouchDB
attack: T1190, T1213.006
more: authentication-bypass, cryptojacking
source: Apache CouchDB, security | https://docs.couchdb.org/en/stable/intro/security.html

CouchDB is a database that speaks HTTP, on 5984.

Before version 3 a new server made everyone an administrator until somebody set a password. Flaws in 2017 and 2022 gave strangers control, and coin miners used both.

- Ask it for /_all_dbs with no login. It should refuse.
- Check that the version is 3.2.2 or later.
- Look for the couchdb user starting a shell.

Apps that work offline copy data to and from it in bursts.

## 5985 WinRM
on: windows, network
also: WinRM/WS-Man, PowerShell Remoting
attack: T1021.006, T1059.001
links: winrm-wsman
more: powershell-abuse, pass-the-hash
source: Microsoft, Windows Remote Management | https://learn.microsoft.com/en-us/windows/win32/winrm/portal

WinRM lets an administrator run commands on another Windows computer. PowerShell remoting uses it.

It is made for the job an attacker wants to do, and it is already there. With one administrator's password or hash, evil-winrm opens a shell. The password is safe on port 5985, but it is not HTTPS.

- Look for wsmprovhost.exe starting things you do not expect.
- Look for one workstation managing others. That is a server's job.
- Limit it to management computers with a firewall rule.

It is on by default on Windows Server, and tools such as Ansible use it every day.

## 5986 WinRM over HTTPS
on: windows, network
also: WinRM/WS-Man, PowerShell Remoting
attack: T1021.006, T1059.001
links: winrm-wsman
more: powershell-abuse
source: Microsoft, installation and configuration for WinRM | https://learn.microsoft.com/en-us/windows/win32/winrm/installation-and-configuration-for-windows-remote-management

Port 5986 is Windows remote management with TLS and a certificate.

It is used for computers outside the domain and in the cloud, so it is the version you are more likely to find facing the internet. Encryption changes nothing about a stolen password.

- Check from outside, above all on cloud servers built from a template.
- Look for logins with local accounts instead of domain ones.
- Check for self-signed certificates and clients told to ignore them.

Cloud management tools open it when a new server is built.

## 6000 X11
on: linux, network
also: X Window System
attack: T1056.001, T1113
more: session-hijacking
source: X.Org, X security | https://www.x.org/releases/current/doc/man/man7/Xsecurity.7.xhtml
source: Nmap, x11-access | https://nmap.org/nsedoc/scripts/x11-access.html

X11 draws program windows on Unix and Linux. It can draw them on another computer's screen, through 6000.

If it is open to everyone, a stranger can see the screen, record every key and type for you. The command "xhost +" does exactly that, and old guides recommend it.

- Check that X runs with "-nolisten tcp", as it does by default now.
- Search start-up scripts for xhost +.
- Use SSH with X forwarding instead.

Universities and engineering firms may still use it between trusted machines.

## 6001 X11, second display
on: linux, network
also: X Window System, display 1
attack: T1056.001, T1113
more: session-hijacking
source: X.Org, X security | https://www.x.org/releases/current/doc/man/man7/Xsecurity.7.xhtml

Each X11 screen has a number. Screen 0 is on 6000 and screen 1 is on 6001.

A second screen is often a virtual one, started by a script that nobody has looked at since. The same rule applies as for the first: anyone allowed in sees all the typing.

- Look for Xvfb or Xvnc started with "-listen tcp".
- Close 6000 to 6063 at the edge of every network.
- Run xhost on that screen, and see whether access control is on.

Test robots that need a pretend screen start one, normally without the network part.

## 6379 Redis
on: linux, network
attack: T1190, T1098.004, T1053.003, T1496.001
links: redis
more: ssh-authorized-keys-persistence, cron-and-systemd-timer-persistence, cryptojacking
source: Redis, security | https://redis.io/docs/latest/operate/oss_and_stack/management/security/

Redis keeps data in memory so that websites are fast. Programs reach it on 6379.

It was made for trusted networks. With no password, an attacker can make Redis write files: an SSH key, a cron job or a web shell. Reading a cache can also give live login sessions.

- Check bind, protected-mode and requirepass in the settings.
- Look for the redis user writing to .ssh or /var/spool/cron.
- Look for the commands CONFIG SET dir, SLAVEOF and MODULE LOAD.

Web servers hit it thousands of times a second. They should be the only ones.

## 6443 Kubernetes API
on: containers, cloud
also: kube-apiserver
attack: T1190, T1552.007, T1610, T1613
links: kubernetes-api
more: kubernetes-rbac-privilege-escalation, kubernetes-secrets-theft, kubernetes-service-account-token-theft
source: Kubernetes, controlling access to the API | https://kubernetes.io/docs/concepts/security/controlling-access/

Port 6443 is the control desk of a Kubernetes cluster. Every command goes through it.

A stolen token or kubeconfig file gives whatever that account may do, and it is often far too much. Clusters have been taken over because "anonymous" was given real rights.

- Ask it for /api/v1/namespaces with no token. It should refuse.
- Read the audit log for new cluster-admin bindings, and for "exec" into containers.
- Allow it only from known addresses, or through a VPN.

Every node and controller talks to it non-stop. Look at people and at new addresses.

## 6514 Syslog over TLS
on: network
also: secure syslog, Syslog
attack: T1685
links: syslog
more: log-clearing-and-defence-impairment
source: RFC 5425, syslog over TLS | https://www.rfc-editor.org/rfc/rfc5425

Port 6514 carries log messages inside TLS, so they arrive whole and nobody on the way can read them.

Logs that have already left are the ones an intruder cannot wipe. Stopping this traffic is therefore one of the first things a careful one tries.

- Raise an alert when a server goes quiet.
- Check that both ends verify certificates, or a false collector could take the logs.
- Look for new exclusions in the forwarder's settings.

Volume follows the working day, with a jump when something is restarted.

## 6667 IRC
on: network, linux
also: Internet Relay Chat
attack: T1071, T1095
more: c2-beaconing
source: RFC 1459, Internet Relay Chat | https://www.rfc-editor.org/rfc/rfc1459

IRC is group chat from 1988. Port 6667 is the usual one, without encryption.

Botnets used it for years: every infected computer joins a channel and waits for orders. Simple Linux bots still do. A server that connects to IRC is nearly always infected.

- Find the program. A Perl or Python script in /tmp is a bot.
- Read the traffic, because it is plain text and shows the orders.
- Look at 6697 as well, which is IRC over TLS.

Some open source projects still talk there, so a developer's own computer may be fine.

## 6881 BitTorrent
on: network, linux, windows
proto: tcp, udp
also: torrent, peer to peer, DHT
attack: T1048
more: data-exfiltration
source: BitTorrent, protocol specification | https://www.bittorrent.org/beps/bep_0003.html

BitTorrent shares files between many people at once. Port 6881 is the first of its traditional range.

It appears high in scan counts, but most of that is not an attack. When somebody's address used to share files, other people's programs keep knocking for days. On a work network, it means pirated files and the malware that comes with them.

- If it comes from outside and nothing answers, ignore it.
- If it starts inside, find the computer and the person.
- Check how much is being uploaded.

Linux downloads and some game updates use BitTorrent quite properly.

## 7000 Cassandra nodes and AirPlay
on: linux, network, cloud
also: Apache Cassandra, AirPlay Receiver, AFS
attack: T1213.006, T1040, T1565.001
links: apache-cassandra
more: data-exfiltration
source: Apache Cassandra, ports it uses | https://cassandra.apache.org/doc/latest/cassandra/overview/faq/index.html
source: SANS Internet Storm Center, port 7000 | https://isc.sans.edu/data/port/7000

Cassandra database servers talk to each other on 7000, or 7001 with encryption. A Mac listening on 7000 is waiting for AirPlay.

Between Cassandra servers there is no login by default. A false server that joins the ring is sent a share of the data.

- Allow 7000 and 7001 only between the ring's own servers.
- Compare nodetool status with the servers you own.
- Turn on encryption between nodes, with certificates that are checked.

The servers gossip once a second. Macs open 7000 by themselves.

## 7001 Oracle WebLogic
on: web, linux, windows
also: WebLogic, T3 protocol
attack: T1190, T1505.003, T1059
links: http
more: insecure-deserialization, web-shell, cryptojacking
source: Oracle, critical patch updates | https://www.oracle.com/security-alerts/
source: NVD, CVE-2020-14882 | https://nvd.nist.gov/vuln/detail/CVE-2020-14882

WebLogic runs big Java applications for banks and governments. Its admin page and its own T3 protocol share port 7001.

It has a long line of flaws that need no login, and several are on CISA's exploited list. New ones are tried within a day of being announced.

- Block T3 and IIOP from outside with a connection filter.
- Keep /console off the internet entirely.
- Look for the WebLogic Java process starting cmd.exe, bash or curl.

Applications talk to it from inside. Nobody outside needs 7001 itself.

## 7070 AnyDesk
on: windows, network
also: RealServer, remote support
attack: T1219, T1133
more: ransomware
source: AnyDesk, firewall settings | https://support.anydesk.com/docs/firewall

AnyDesk gives remote control of a computer. When two computers can reach each other directly, it uses 7070.

It is a favourite of ransomware crews and phone scammers, since it is free, signed and quick to install without a prompt. They set a fixed password and come back when they like.

- Look for AnyDesk in a user's folder or in ProgramData, where a scripted install puts it.
- Read ad_svc.trace and connection_trace.txt for who connected and when.
- Block it if your company uses something else.

Small firms do use it for support. Old video servers used 7070 too.

## 7443 HTTPS admin page
on: web, network, linux
also: alternate HTTPS, UniFi Protect, Oracle HTTP Server
attack: T1190, T1133
links: https-tls
more: brute-force-and-password-guessing
source: Ubiquiti, required ports reference | https://help.ui.com/hc/en-us/articles/218506997-Required-Ports-Reference
source: SANS Internet Storm Center, port 7443 | https://isc.sans.edu/data/port/7443

Port 7443 is one more place to put a secure page. Ubiquiti's camera system and some Oracle servers use it.

An admin page on an odd port feels hidden and is not. Services such as Shodan list it within days.

- Look at the certificate, which usually names the product.
- Decide who needs it, and allow only them.
- Update it as often as the thing on 443.

If you own a UniFi camera system, expect to see it at home.

## 7547 Router management (TR-069)
on: network
also: CWMP, TR-069
attack: T1190, T1584.005, T1059.004
more: os-command-injection
source: Broadband Forum, TR-069 | https://www.broadband-forum.org/pdfs/tr-069-1-6-1.pdf
source: SANS Internet Storm Center, port 7547 | https://isc.sans.edu/diary/21763

Internet providers use TR-069 to set up and update the router in your home. The router listens on 7547 for a nudge.

It should listen only to the provider. In November 2016 a Mirai copy attacked it and knocked about 900,000 Deutsche Telekom customers offline. Scanning has gone on ever since.

- Check your own address from outside for 7547.
- If it answers, ask the provider, or replace the router with your own.
- Look for the router's DNS servers changing by themselves.

A connection from your provider's own address is the feature working.

## 7680 Windows update sharing
on: windows, network
also: Delivery Optimization, WUDO
attack: T1046
more: port-scanning-and-service-discovery
source: Microsoft, Delivery Optimization | https://learn.microsoft.com/en-us/windows/deployment/do/waas-delivery-optimization-faq

Windows computers pass pieces of updates to each other on 7680, to save downloading them twice.

It ranks high in scan counts, and nearly all of it is harmless. Windows looks for peers, and an old address keeps being tried. No attack in the wild is known to use it.

- If it is blocked at the edge, ignore it.
- Set the download mode by policy, so sharing stays inside the office.
- If a computer that is not Windows listens on 7680, find out why.

It is busiest after the second Tuesday of the month, when Microsoft's updates come out.

## 7777 Oracle web server and games
on: web, network, linux, windows
proto: tcp, udp
also: Oracle HTTP Server, Terraria, Unreal, game server
attack: T1190, T1498
links: http
more: port-scanning-and-service-discovery
source: Oracle, port numbers | https://docs.oracle.com/en/middleware/fusion-middleware/12.2.1.4/asadm/port-numbers.html
source: Terraria wiki, server | https://terraria.wiki.gg/wiki/Server

Oracle's web server listens on 7777 by default. So does Terraria, along with other games.

The risks are very different. One may be the way into a company's finance system, and the other may be knocked offline by an angry player.

- Ask it for a web page. An answer means it is not the game.
- For Oracle, check the patch level and which applications sit behind it.
- For a game, keep it on a separate computer from anything you care about.

People host games at home in the evenings, on purpose.

## 7946 Docker Swarm gossip
on: network, containers, cloud, linux
proto: tcp, udp
also: Docker Swarm node communication, Swarm mode, Docker orchestration, Docker Swarm
attack: T1046, T1040
links: docker-swarm
source: Docker, overlay networks | https://docs.docker.com/engine/network/drivers/overlay/

Computers in a Docker Swarm use 7946 to tell each other who is alive and where containers are.

It shows the shape of the cluster to anyone who can listen. Blocking it splits the cluster in two, which looks like a fault and not an attack.

- Allow it only between swarm members, on TCP and UDP.
- Check it is closed on the public side of cloud servers.
- If containers cannot find each other, look here first.

Small packets go out every second or so, for ever.

## 8000 Web apps, second choice
on: web, linux, network
also: alternate HTTP, Django, Splunk, camera web page
attack: T1190, T1083, T1105
links: http
more: path-traversal, data-exfiltration
source: Python, http.server | https://docs.python.org/3/library/http.server.html
source: Splunk, network ports | https://help.splunk.com/en/splunk-enterprise/administer/inherit-a-splunk-deployment/10.0/inherited-deployment-tasks/components-and-their-relationship-with-the-network

Port 8000 is used by test websites, Splunk, camera software and Python's built-in web server.

One line of Python shares a whole folder here. Attackers use it to move tools between computers, and developers use it and forget it. Both leave files open to anyone nearby.

- Look for python with http.server in the process list.
- See whether a page called "Directory listing" comes back.
- For Splunk or a camera, check its version and who can reach it.

Developers open and close it many times a day on their own computers.

## 8001 Kubernetes proxy and web apps
on: web, containers, linux
also: kubectl proxy, alternate HTTP
attack: T1552.007, T1613, T1190
links: kubernetes-api, http
more: kubernetes-secrets-theft
source: Kubernetes, kubectl proxy | https://kubernetes.io/docs/reference/kubectl/generated/kubectl_proxy/

The command "kubectl proxy" opens a cluster's control desk on 8001, already signed in. Ordinary web apps use the number too.

Whoever can reach that port acts as the person who started it, with no password. It listens on that computer only, unless somebody adds an option to share it.

- Look for kubectl proxy with --address=0.0.0.0 or a loose --accept-hosts.
- Stop it when the job is finished.
- For anything else on 8001, name the product first.

Engineers run it on their own laptop for a few minutes at a time.

## 8008 Web apps and Matrix chat
on: web, network, linux
also: alternate HTTP, Synapse, Matrix, Chromecast
attack: T1190, T1040
links: http
more: brute-force-and-password-guessing
source: Synapse, installation | https://element-hq.github.io/synapse/latest/setup/installation.html
source: IANA, http-alt | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=8008

Port 8008 is one of the official spare numbers for web pages. The Matrix chat server Synapse starts there, and Chromecasts answer on it.

Synapse expects a web server in front to add encryption. If 8008 itself faces the internet, logins and messages between people and the server cross in the clear.

- Tie Synapse to 127.0.0.1 and publish only the proxy.
- Check that anyone cannot simply register.
- On an office network, find out who plugged in the Chromecast.

Televisions and speakers with Google's casting built in answer here all day.

## 8009 Tomcat connector (AJP)
on: linux, web
also: AJP, Ghostcat, Apache JServ Protocol
attack: T1190, T1083
links: http
more: file-inclusion, path-traversal
source: Apache Tomcat 9 security | https://tomcat.apache.org/security-9.html
source: NVD, CVE-2020-1938 | https://nvd.nist.gov/vuln/detail/CVE-2020-1938

Port 8009 joins a web server to the Tomcat application server behind it. It speaks AJP, not HTTP.

AJP trusts whoever connects. The Ghostcat flaw of 2020 let a stranger read files from the application, passwords included, and sometimes run code. It was open by default until then.

- Remove the AJP connector from server.xml if nothing uses it.
- If something does, tie it to 127.0.0.1 and set a secret.
- Check for it on every old product that carries Tomcat inside.

Only the web server in front should ever connect. Chromecasts also answer on 8009, for a different reason.

## 8080 Web apps and proxies
on: web, network
also: HTTP, HTTP proxy, alternate HTTP, Tomcat, Jenkins
attack: T1190, T1505.003, T1110
links: http, http-proxy
more: web-shell, brute-force-and-password-guessing, server-side-request-forgery
source: Apache Tomcat, manager app | https://tomcat.apache.org/tomcat-10.1-doc/manager-howto.html
source: Jenkins, securing Jenkins | https://www.jenkins.io/doc/book/security/securing-jenkins/

Port 8080 is the web's second door. Tomcat, Jenkins, routers, cameras and proxies all use it.

What sits here is often a tool for administrators, with more power and less care than the main site. An open Jenkins runs any command. Tomcat's manager page installs any program.

- Find out what it is, then whether it asks for a login.
- Try the factory password before somebody else does.
- Look for new .war or .jsp files on Java servers.

Developers, home routers and offices with a web proxy all use it for good reasons.

## 8081 Web apps, third choice
on: web, linux, network
also: alternate HTTP, Nexus Repository, Apache Flink
attack: T1190, T1610
links: http
more: supply-chain-compromise, authentication-bypass
source: Sonatype Nexus, installation | https://help.sonatype.com/en/installation-and-upgrades.html
source: NVD, CVE-2020-17519 (Flink) | https://nvd.nist.gov/vuln/detail/CVE-2020-17519

Port 8081 holds whatever did not fit on 8080, such as the Nexus software store or Flink's dashboard.

Both of those matter. Nexus holds the parts that go into your own software, and an open Flink page runs any Java program you hand it.

- Name the product before you judge the port.
- Check that uploading needs a login.
- Look for packages or jobs that nobody on the team added.

Phones, tablets and antivirus agents also open 8081 for their own helpers.

## 8082 Artifactory and web apps
on: web, linux, containers
also: JFrog Artifactory, alternate HTTP
attack: T1190, T1195.002, T1552.001
links: http
more: supply-chain-compromise, ci-cd-secret-leakage
source: JFrog, system architecture | https://docs.jfrog.com/installation/docs/system-architecture

Artifactory, a store for the parts that go into software, takes its traffic on 8082. Many smaller web tools use the number as well.

Build systems trust what comes out of that store. Someone who can write to it can put bad code into every product you ship, without touching the source.

- Check that guests cannot browse or upload.
- Look for a package replaced under the same version number.
- Replace access tokens that have no end date.

Build servers fetch from it hundreds of times an hour.

## 8083 Kafka Connect and web apps
on: web, linux, containers
also: Kafka Connect, alternate HTTP, MQTT over WebSocket
attack: T1190, T1552.001, T1213
links: apache-kafka, http
more: insecure-deserialization, data-exfiltration
source: Apache Kafka, Connect user guide | https://kafka.apache.org/41/kafka-connect/user-guide/
source: NVD, CVE-2023-25194 | https://nvd.nist.gov/vuln/detail/CVE-2023-25194

Kafka Connect moves data between Kafka and databases. It takes its orders on 8083.

There is no login unless you add one. A stranger can read the settings of each connector, some with database passwords in them, or make a new connector that copies the data out. A 2023 flaw also let them run code.

- Ask it for /connectors from outside. It should not answer.
- Look for connectors that no team recognises.
- Keep passwords in a secrets store, not in the connector's settings.

Deployment tools call it when a new version goes out, and monitoring asks for its status.

## 8085 Bamboo and web apps
on: web, linux, windows
also: Atlassian Bamboo, alternate HTTP
attack: T1190, T1072, T1552.001
links: http
more: ci-cd-secret-leakage, supply-chain-compromise
source: Atlassian, ports used by its products | https://support.atlassian.com/atlassian-knowledge-base/kb/ports-used-by-atlassian-data-center-applications/

Bamboo builds software and puts it on servers. Its page is on 8085.

To do that job it holds the keys to every one of those servers. Anyone who can edit a build plan can run commands wherever Bamboo deploys.

- Keep it inside, and update it soon after each Atlassian notice.
- Look for build steps changed outside working hours.
- See who may edit plans, and shorten the list.

Developers watch it all day, and build agents check in every few seconds.

## 8088 Web admin pages and Hadoop
on: web, linux, ot
also: Hadoop YARN, Ignition, Splunk HEC
attack: T1190, T1496.001
links: http
more: cryptojacking
source: Apache Hadoop, securing the cluster | https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-common/SecureMode.html
source: Inductive Automation, Ignition ports | https://docs.inductiveautomation.com/docs/8.3/appendix/reference-pages/gateway-port-reference

Port 8088 shows the job list of a Hadoop cluster. It is also the home of Ignition, software that runs factory screens.

A Hadoop cluster with no login runs any job a stranger sends, and coin miners send plenty. An Ignition gateway on the internet is a way into a plant.

- See which one it is. The page title will tell you.
- On Hadoop, look for jobs from a user called dr.who, which means "nobody signed in".
- For Ignition, take it off the internet and turn on its login for every page.

Data teams watch the Hadoop page all day from inside.

## 8089 Splunk management
on: linux, windows, network
also: Splunk, splunkd, universal forwarder
attack: T1190, T1072, T1059
more: brute-force-and-password-guessing
source: Splunk, network ports | https://help.splunk.com/en/splunk-enterprise/administer/inherit-a-splunk-deployment/10.0/inherited-deployment-tasks/components-and-their-relationship-with-the-network

Splunk takes management commands on 8089, both on the main server and on many of the agents that send logs to it.

An administrator can push an app to an agent, and an app may contain a script. So one Splunk password can run code on every server that sends logs. Public tools do it in a single command.

- Check that agents do not share a password, or still use "changeme".
- Close 8089 on agents that do not need it.
- Look for apps pushed from anywhere but your deployment server.

Agents call the deployment server every minute or so.

## 8090 Web apps and Confluence
on: web, linux
also: Atlassian Confluence, alternate HTTP
attack: T1190, T1505.003, T1136
links: http
more: web-shell, os-command-injection, authentication-bypass
source: Atlassian, ports used by Atlassian applications | https://confluence.atlassian.com/kb/ports-used-by-atlassian-applications-960136309.html
source: CISA, Confluence flaw CVE-2023-22515 | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-289a

Confluence, the company wiki, runs on 8090. So do several other tools.

A wiki holds passwords, network plans and how-to notes. Flaws in 2022 and 2023 let strangers run commands or make themselves an administrator, and attackers were using both before most people had updated.

- Check the version against Atlassian's notices.
- Look for administrators you do not know, and for new plug-ins.
- Search the wiki for the word "password", as an attacker would.

It normally sits behind a proxy on 443, so 8090 itself need not be open to anybody.

## 8181 GlassFish and web apps
on: web, linux
also: GlassFish, Payara, alternate HTTPS
attack: T1190, T1505.003
links: https-tls
more: web-shell, path-traversal
source: Eclipse GlassFish, quick start guide | https://glassfish.org/docs/latest/quick-start-guide.html

GlassFish, which runs Java applications, serves its secure pages on 8181. Other tools borrow the number.

The pages here are only as safe as the application behind them. The admin console on 4848 is the bigger prize, and the two are usually open together.

- If 8181 is open, check 4848 in the same breath.
- Look for .war files deployed by nobody on the team.
- Make sure the version is still supported, because many are not.

Java developers see it daily on their own computers.

## 8200 HashiCorp Vault
on: network, cloud, linux
also: HashiCorp Vault API, Vault API, Vault
attack: T1555, T1552, T1078.004
links: hashicorp-vault
more: secrets-manager-theft
source: HashiCorp, Vault production hardening | https://developer.hashicorp.com/vault/docs/concepts/production-hardening

Vault keeps passwords and keys, and hands them to programs that ask on 8200.

It is the one place that opens everything else. The usual loss is not a flaw but a token, left in a build system or a laptop, that can read far more than it needs.

- Read the audit log for one token that reads many secrets.
- Look for use of the root token, which should be destroyed after set-up.
- Check what a stranger can see at /v1/sys/health.

Programs renew their tokens every few minutes. A list of all secrets is not normal for a program.

## 8201 Vault cluster traffic
on: network, cloud, linux
also: HashiCorp Vault cluster, HashiCorp Vault, Vault, Vault API
attack: T1040, T1557
links: hashicorp-vault
source: HashiCorp, Vault high availability | https://developer.hashicorp.com/vault/docs/concepts/ha

Vault servers in one cluster pass requests to the leader and copy data over 8201.

They make their own certificates for it, so it is hard to listen to. If a load balancer opens the traffic in the middle, the cluster breaks or becomes weaker.

- Allow it only between the Vault servers.
- Check that no proxy ends TLS on the way.
- Look for a server joining that you did not build.

The leader and its standbys keep connections open all the time.

## 8291 MikroTik Winbox
on: network
also: Winbox, RouterOS
attack: T1190, T1110, T1090
more: brute-force-and-password-guessing, on-path-attack
source: MikroTik, services and ports | https://manual.mikrotik.com/docs/system-information-and-utilities/services
source: NVD, CVE-2018-14847 | https://nvd.nist.gov/vuln/detail/CVE-2018-14847

Winbox is the program that manages MikroTik routers, on 8291.

A 2018 flaw let anyone fetch the password file, and routers that were never updated are still being collected. Taken routers join botnets or carry other people's traffic.

- Allow 8291 only from your own address, or over a VPN.
- Look for a SOCKS proxy, a scheduler script or a user you did not make.
- After updating, change the password. The old one may be known.

Small internet providers manage hundreds of routers this way, from one office.

## 8300 Consul servers
on: network, cloud, linux
also: Consul server RPC, HashiCorp Consul, Consul agent, Consul
attack: T1213, T1040
links: consul
source: HashiCorp, Consul ports | https://developer.hashicorp.com/consul/docs/reference/architecture/ports

Consul keeps track of services in a data centre. Its servers talk to each other and to the agents on 8300.

Without TLS and access rules, somebody on the network can join in and read the service list, or change the stored settings.

- Allow it from Consul agents only.
- Check that verify_incoming and verify_outgoing are on.
- Look for a server in the list that you did not add.

Every agent keeps a connection to a server open.

## 8301 Consul gossip, local
on: network, cloud, linux
proto: tcp, udp
also: Consul LAN gossip, HashiCorp Consul, Consul agent, Consul
attack: T1046, T1498
links: consul
source: HashiCorp, Consul ports | https://developer.hashicorp.com/consul/docs/reference/architecture/ports

Consul agents in one data centre use 8301 to notice when another agent appears or dies.

One shared key encrypts it. Without that key set, anyone on the network can join, announce false services, or make healthy ones look dead.

- Check that gossip encryption is on, and change the key when staff leave.
- Compare "consul members" with your list of servers.
- Close it on every public address.

Each agent sends small packets several times a second.

## 8302 Consul gossip between sites
on: network, cloud, linux
proto: tcp, udp
also: Consul WAN gossip, HashiCorp Consul, Consul agent, Consul
attack: T1046, T1199
links: consul
source: HashiCorp, Consul ports | https://developer.hashicorp.com/consul/docs/reference/architecture/ports

Consul servers in different data centres use 8302 to find each other.

It crosses between sites, so it is the Consul port most likely to be opened on a public address by mistake. It joins sites that may trust each other too much.

- Send it through a VPN or a private link.
- Allow only the other sites' Consul servers.
- Agents that are not servers never need it, so look for any that try.

With one data centre, nothing should use 8302 at all.

## 8443 HTTPS, second choice
on: web, network, linux
also: alternate HTTPS, Plesk, UniFi, firewall admin page
attack: T1190, T1133, T1110
links: https-tls
more: vpn-account-abuse, authentication-bypass, web-shell
source: CISA, known exploited vulnerabilities | https://www.cisa.gov/known-exploited-vulnerabilities-catalog
source: SANS Internet Storm Center, port 8443 | https://isc.sans.edu/data/port/8443

Port 8443 is the usual home for a second secure page: firewalls, UniFi controllers, Plesk and many Java products.

It is often the management side of a security product. Flaws there have led straight into networks, because the product is trusted by everything behind it.

- Read the certificate and the page title to name the product.
- Check that product and version against CISA's exploited list.
- Move management to an inside address, and leave only what customers need.

Kubernetes, test servers and phone apps use it in ordinary ways too.

## 8500 Consul API and page
on: network, cloud, linux
also: Consul HTTP API, HashiCorp Consul, Consul agent, Consul
attack: T1190, T1552, T1059
links: consul
more: secrets-manager-theft, cryptojacking
source: HashiCorp, Consul security model | https://developer.hashicorp.com/consul/docs/security/security-models/core

Port 8500 is Consul's web page and its programming door. It shows every service and the key-value store.

People keep passwords in that store. With script checks turned on and no access rules, a stranger can register a "health check" that is really a command, and every agent will run it.

- Open /v1/catalog/services from outside. It should refuse.
- Check that enable_script_checks is off, or limited to local ones.
- Turn on ACLs with a default of deny.

Programs ask their own computer's agent on 127.0.0.1. Requests from elsewhere are the ones to look at.

## 8600 Consul DNS
on: network, cloud, linux
proto: udp, tcp
also: HashiCorp Consul, Consul agent, Consul
attack: T1046, T1590.002
links: consul, dns
more: port-scanning-and-service-discovery
source: HashiCorp, Consul DNS | https://developer.hashicorp.com/consul/docs/services/discovery/dns-overview

Consul answers DNS questions on 8600, so a program can ask for a service by name and get a healthy address.

An intruder can ask too, and gets a tidy map of what runs where. Nobody logs these questions unless they are told to.

- Keep it inside, or behind your main DNS server.
- Look for one computer asking about services it does not use.
- Check that it refuses to look up outside names for strangers.

Busy programs ask before every connection.

## 8728 MikroTik API
on: network
also: RouterOS API
attack: T1110, T1040, T1090
more: brute-force-and-password-guessing
source: MikroTik, services and ports | https://manual.mikrotik.com/docs/system-information-and-utilities/services

Programs manage MikroTik routers through 8728. The safe version, with TLS, is 8729.

Guessing tools like it because it answers fast and is often forgotten when the web page is closed. One good password gives the whole router.

- Turn off the service under IP, Services, unless a program needs it.
- If it is needed, use 8729 and name the allowed address.
- Look for logins "via api" in the router's log.

Billing systems at small internet providers use it to add and remove customers.

## 8787 RStudio
on: web, linux
also: RStudio Server, Posit Workbench
attack: T1110, T1059, T1078.003
links: http
more: brute-force-and-password-guessing, cryptojacking
source: Posit, network port and address | https://docs.posit.co/ide/server-pro/access_and_security/network_port_and_address.html

RStudio Server gives people who work with statistics a full desk in the browser, on 8787.

It signs people in with their Linux account, so a guessed password is a shell on the server. The page has a terminal tab to make it easier still. Class servers with simple passwords are the usual victims.

- Put it behind HTTPS and a VPN.
- Look for rserver starting programs that are not R.
- Stop accounts such as "student" or "rstudio" from having the same word as a password.

A lecture brings thirty logins in two minutes.

## 8880 Web panels
on: web, network, linux
also: Plesk, WebSphere, alternate HTTP
attack: T1190, T1110
links: http
more: brute-force-and-password-guessing, insecure-deserialization
source: Plesk, ports used by Plesk | https://docs.plesk.com/en/administrator-documentation/account-administration/plesk-administration/ports-used-by-plesk/
source: SANS Internet Storm Center, port 8880 | https://isc.sans.edu/data/port/8880

Port 8880 is Plesk's hosting page without encryption. IBM WebSphere uses the same number to take admin commands.

A hosting panel opens every site on a server. WebSphere's version accepted dangerous Java objects for years, so old copies are still looked for.

- Send Plesk users to 8443 and close 8880.
- For WebSphere, allow only the management server.
- Look for new sites, users or cron jobs in the panel.

UniFi guest Wi-Fi pages also use 8880, inside the building.

## 8883 MQTT over TLS
on: network, ot, linux
also: MQTTS, secure MQTT, MQTT
attack: T1071.005, T1573, T1213
links: mqtt
more: c2-beaconing
source: OASIS, MQTT version 5.0 | https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html
source: Claroty, IOCONTROL | https://claroty.com/team82/research/inside-a-new-ot-iot-cyber-weapon-iocontrol

Port 8883 is MQTT inside TLS. Sensors and smart devices use it to reach a broker, often in the cloud.

You cannot see the topics, only the destination. The IOCONTROL malware used exactly this port to run infected routers and fuel systems, since it looks like any smart device.

- List which devices should use 8883, and with which broker.
- Look for routers, controllers or servers that start using it.
- Give each device its own certificate, so one can be cancelled.

Cloud services from Amazon, Microsoft and others use 8883 for real devices.

## 8888 Jupyter and test sites
on: web, linux, cloud
also: Jupyter Notebook, alternate HTTP
attack: T1190, T1059.006, T1496.001
links: http
more: cryptojacking, instance-metadata-credential-theft
source: Jupyter Server, security | https://jupyter-server.readthedocs.io/en/latest/operators/security.html
source: SANS Internet Storm Center, port 8888 | https://isc.sans.edu/data/port/8888

Jupyter notebooks run Python in a web page, usually on 8888. Proxies and test sites use it too.

An open notebook is a command line with a friendly face. In the cloud it can also read the server's own access keys. Coin miners look for these day and night.

- Open it from outside. It must ask for a token or a password.
- Look for terminals opened from the notebook, and for new files with odd names.
- Tie it to 127.0.0.1 and reach it through SSH.

Data teams use it all day. The trouble starts when it moves from a laptop to a server.

## 9000 Admin tools and PHP
on: web, linux, containers
also: Portainer, SonarQube, PHP-FPM, MinIO
attack: T1190, T1610, T1059
links: http
more: container-runtime-socket-abuse, exposed-object-storage
source: Portainer, installation | https://docs.portainer.io/start/install-ce/server/docker/linux
source: PHP, FPM configuration | https://www.php.net/manual/en/install.fpm.configuration.php

Port 9000 may be Portainer (which runs Docker), SonarQube (which reads your code), MinIO storage, or PHP itself.

Each is a prize. Portainer controls every container. PHP-FPM is not a web page at all, and anyone who can talk to it directly can run PHP code.

- Name it first. No answer to a browser suggests PHP-FPM.
- Tie PHP-FPM to 127.0.0.1 or a socket file.
- Check the others for default logins such as admin/admin or minioadmin.

Development servers are full of these. Production servers should show them to nobody.

## 9001 Tor relays and others
on: network, linux
also: Tor, ORPort, MinIO console, Supervisor
attack: T1090.003, T1573
more: c2-beaconing, data-exfiltration
source: Tor, relay set-up | https://community.torproject.org/relay/setup/
source: Tor, metrics relay search | https://metrics.torproject.org/rs.html

Many Tor relays listen on 9001, so a computer that connects out on it may be using Tor. MinIO's console and Supervisor use it too.

Tor hides where traffic is going. Some ransomware uses it for its chat page, and some malware for its orders. It is also how plenty of people keep their browsing private.

- Look the address up in Tor's own relay search.
- See which program made the connection, and whether a person was at the keyboard.
- On a server there is seldom an innocent reason.

Journalists, researchers and privacy-minded people use Tor every day.

## 9042 Cassandra
on: network, linux, cloud
also: Apache Cassandra CQL, Apache Cassandra, CQL
attack: T1213.006, T1078.001, T1190
links: apache-cassandra
more: data-exfiltration, brute-force-and-password-guessing
source: Apache Cassandra, security | https://cassandra.apache.org/doc/latest/cassandra/managing/operating/security.html

Cassandra is a database spread over many servers. Programs ask it questions on 9042.

It lets everyone in until somebody turns logins on, and then the first login is cassandra/cassandra. If functions written by users are allowed, a guest may be able to run code.

- Check that authenticator is not AllowAllAuthenticator.
- Try the default login on your own cluster.
- Look for one client that reads whole tables.

Apps keep connections open to every server in the cluster.

## 9080 API gateways and WebSphere
on: web, containers, linux
also: Apache APISIX, WebSphere Liberty, alternate HTTP
attack: T1190, T1557
links: http
more: authentication-bypass, server-side-request-forgery
source: Apache APISIX, getting started | https://apisix.apache.org/docs/apisix/getting-started/README/
source: NVD, CVE-2022-24112 | https://nvd.nist.gov/vuln/detail/CVE-2022-24112

APISIX, a gate that sits in front of a company's APIs, takes web requests on 9080. IBM's WebSphere uses it too.

A gate sees every request and every token that passes through. A 2022 flaw let strangers get round its address check and run code, helped by a default admin key that many had never changed.

- Change the admin key, and check 9180, where the admin side lives.
- Compare the list of routes with what the team thinks is there.
- Look for a route with a script in it.

Behind a load balancer it is one of the busiest ports there is.

## 9090 Prometheus and admin pages
on: network, cloud, containers, linux
also: Prometheus, Prometheus server, PromQL, Cockpit, Openfire
attack: T1190, T1046, T1552
links: prometheus, http
more: port-scanning-and-service-discovery, authentication-bypass
source: Prometheus, security model | https://prometheus.io/docs/operating/security/
source: NVD, CVE-2023-32315 (Openfire) | https://nvd.nist.gov/vuln/detail/CVE-2023-32315

Prometheus collects measurements from servers and shows them on 9090. Cockpit, for Linux, and the Openfire chat server use it as well.

Prometheus has no login by itself, and its target list is a map of your network. Openfire's page had a flaw in 2023 that let strangers make an administrator.

- Open /targets and /config from outside. Neither should answer.
- Put a proxy with a login in front.
- For Openfire or Cockpit, check the version and the list of users.

Dashboards ask Prometheus the same questions every few seconds.

## 9092 Apache Kafka
on: network, cloud, linux
also: Apache Kafka broker, Kafka, Kafka broker
attack: T1213, T1565, T1078
links: apache-kafka
more: data-exfiltration
source: Apache Kafka, security | https://kafka.apache.org/documentation/#security

Kafka passes streams of events between programs: orders, clicks, payments. Programs connect on 9092.

With no login set, which is how it starts, anyone can read every stream from the beginning or add false events. One reader can copy months of business in an evening.

- List the consumer groups, and ask about any you do not know.
- Turn on SASL logins and rules for each topic.
- Look for a client that starts reading from the oldest message.

Steady, heavy traffic is what Kafka is for.

## 9100 Network printers
on: network
also: JetDirect, raw printing, PJL, node exporter
attack: T1210, T1005
more: port-scanning-and-service-discovery
source: CUPS, network protocols supported | https://www.cups.org/doc/network.html
source: Prometheus, node exporter | https://prometheus.io/docs/guides/node-exporter/

Printers accept raw jobs on 9100. Whatever is sent is printed, with no login. On Linux servers the same number is often Prometheus's node exporter.

Strangers print rude pages, or empty the paper tray. A printer language called PJL can also read files from some models, including saved jobs and address books.

- Check that no printer has a public address.
- Allow 9100 only from the print server.
- On Linux, close the node exporter to outsiders, because it describes the whole server.

Offices send every job this way, all day.

## 9200 Elasticsearch
on: linux, network
also: OpenSearch
attack: T1190, T1530, T1485
links: elasticsearch
more: data-exfiltration, exposed-object-storage
source: Elastic, security settings | https://www.elastic.co/docs/deploy-manage/security

Elasticsearch stores and searches documents. Programs talk to it over HTTP on 9200.

Before version 8 it started with no password. Billions of records have leaked from open ones, usually found by people who just looked. Others were wiped, with a note asking for money.

- Ask it for /_cat/indices with no login. It should refuse.
- Look for an index called read_me or similar.
- Look for large scroll or snapshot requests from a new address.

Log shippers write to it every second, and Kibana reads from it.

## 9300 Elasticsearch nodes
on: linux, network
also: OpenSearch transport, Elasticsearch
attack: T1046, T1213
links: elasticsearch
more: insecure-deserialization
source: Elastic, networking settings | https://www.elastic.co/docs/reference/elasticsearch/configuration-reference/networking-settings

Elasticsearch servers in one cluster talk to each other on 9300. Programs should use 9200 instead.

A false server that joins gets copies of the data. Old versions also unpacked Java objects sent here, which let strangers run code.

- Allow it only between the cluster's own servers.
- Turn on TLS for transport, which the free version includes.
- Look at the list of nodes for one you did not build.

When a server restarts, a lot of data moves across 9300. That is the cluster healing.

## 9389 Active Directory Web Services
on: identity, windows
also: ADWS
attack: T1087.002, T1069.002, T1018
links: active-directory-web-services, ldap
more: port-scanning-and-service-discovery
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements

The PowerShell commands for Active Directory talk to domain controllers on 9389, not on 389.

That is useful to an attacker. Many teams watch LDAP closely and never look here. Tools such as SOAPHound read the whole directory through it for that reason.

- List who connects. It should be administrators' computers and a few servers.
- Look for a workstation that has never used it before.
- Turn on directory access logging on the domain controllers, which records these reads too.

Admins running Get-ADUser, and the AD Administrative Center, are the normal sources.

## 9418 Git
on: web, network, linux
also: Git protocol, git daemon
attack: T1213.003, T1552.001
links: git-protocol
more: ci-cd-secret-leakage, supply-chain-compromise
source: Git, git-daemon | https://git-scm.com/docs/git-daemon

The Git program can share code by itself on 9418, with no login and no encryption.

It was made for public projects. If a private one is shared this way, its whole history goes with it, passwords deleted years ago included. If it accepts changes, anyone can add code.

- Run git ls-remote against your own server from outside.
- Check that receive-pack is off.
- Search the history for keys, then replace every key you find.

Most projects now use HTTPS or SSH, so 9418 is rare.

## 9443 HTTPS admin tools
on: web, network, linux
also: alternate HTTPS, Portainer, WSO2, vSphere
attack: T1190, T1078
links: https-tls
more: authentication-bypass, brute-force-and-password-guessing
source: Portainer, installation | https://docs.portainer.io/start/install-ce/server/docker/linux
source: SANS Internet Storm Center, port 9443 | https://isc.sans.edu/data/port/9443

Port 9443 is a common address for admin tools with encryption, such as Portainer, WSO2 and parts of VMware.

These tools control many other machines, so one login is worth a lot. A new Portainer lets the first visitor choose the administrator's password.

- Finish the set-up at once after installing, before somebody else does.
- Check the version, and whether it needs to face outside at all.
- Turn on a second login check if the product has one.

On a private network it is ordinary. From the internet it nearly always is not.

## 9600 OMRON FINS
on: ot, network
proto: udp, tcp
also: OMRON, FINS
attack: T0883, T0888, T1692.001, T0843
more: plc-logic-modification, unauthorised-control-commands-and-safety-system-manipulation
source: Nmap, omron-info | https://nmap.org/nsedoc/scripts/omron-info.html
source: CISA AA22-103A, APT tools for industrial systems | https://www.cisa.gov/news-events/cybersecurity-advisories/aa22-103a

FINS is how OMRON controllers and their software talk, on 9600.

It has no real login. The PIPEDREAM malware could find OMRON controllers and change them, and Unit 42 saw CyberAv3ngers try this port in October 2025.

- Check from outside that 9600 is closed on UDP and TCP.
- Set write protection on the controller, with the switch if it has one.
- Look for any new address that sends FINS commands.

Operator screens read values from it several times a second.

## 9999 Assorted tools and gadgets
on: network, web, linux, windows
also: Kasa smart plug, admin page
attack: T1190, T1046
links: http
more: port-scanning-and-service-discovery
source: SANS Internet Storm Center, port 9999 | https://isc.sans.edu/data/port/9999

Port 9999 belongs to nobody in particular. Router test pages, game servers, crypto miners and Kasa smart plugs all use it.

People pick 9999 when they want a number that is easy to remember, so what is here is often home-made and unfinished. Scanners know that.

- Find the program. The number tells you nothing.
- If it is a smart plug or a camera, keep it on a separate network.
- If it is a miner's status page, find out who installed the miner.

At home it is most likely a gadget.

## 10000 Webmin
on: linux, web
also: Usermin, NDMP, backup
attack: T1190, T1110, T1059.004
links: http
more: brute-force-and-password-guessing, os-command-injection
source: Webmin, security alerts | https://webmin.com/security/
source: NVD, CVE-2019-15107 | https://nvd.nist.gov/vuln/detail/CVE-2019-15107

Webmin is a web page for running a Linux server, on 10000. Some backup systems use the number for NDMP.

It runs as root, so a login is the whole server. In 2019 it turned out that somebody had hidden a back door in the official download for more than a year. Botnets still try it.

- Check the version, and that it is 1.930 or later.
- Allow it only from your own address or a VPN.
- Look for logins in /var/webmin/miniserv.log.

Many small hosting companies use it daily. Storage units talk to backup servers on 10000 at night.

## 10001 Fuel tank gauges and Ubiquiti
on: ot, network
proto: tcp, udp
also: ATG, automatic tank gauge, Veeder-Root, Ubiquiti discovery
attack: T0883, T0836, T0801, T1498.002
more: unauthorised-control-commands-and-safety-system-manipulation
source: CISA, hardening automatic tank gauges | https://www.cisa.gov/resources-tools/resources/cisa-and-partners-urge-hardening-automatic-tank-gauge-systems
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

On TCP, 10001 is often the gauge that measures fuel under a petrol station. On UDP, it is how Ubiquiti radios find each other.

The gauges usually have no password. A stranger can read the stock, rename tanks, or change the limits that set off a leak alarm. The Ubiquiti side can be used to flood others.

- If you run petrol stations, check every site's address for 10001.
- Put the gauge behind a VPN, and set its access code.
- On Ubiquiti gear, turn off discovery on the side that faces the internet.

A fuel company's own server polls each gauge a few times a day.

## 10050 Zabbix agent
on: linux, windows, network
also: Zabbix
attack: T1059, T1210
more: living-off-the-land-binaries
source: Zabbix, security best practices | https://www.zabbix.com/documentation/current/en/manual/best_practices/security

The Zabbix agent sits on a server and answers questions from the monitoring system on 10050.

It is on every server, and with remote commands turned on it will run what it is told. Someone who takes the Zabbix server can then reach them all.

- Read Server= in the agent's settings. It should name one address.
- Check whether system.run is allowed, and turn it off if you can.
- Look for the zabbix user starting a shell.

One address asking many small questions a minute is the monitoring system at work.

## 10051 Zabbix server
on: linux, network
also: Zabbix trapper
attack: T1190, T1210
more: sql-injection
source: Zabbix, security best practices | https://www.zabbix.com/documentation/current/en/manual/best_practices/security
source: Zabbix, security advisories | https://www.zabbix.com/security_advisories

The Zabbix server listens on 10051 for results sent in by agents.

It knows every server and often holds the passwords to check them. Flaws in Zabbix have let people sign in or run commands without a proper login.

- Check the version against the security page.
- Allow 10051 only from your own agents.
- Turn on encryption with a key for each agent.

Agents outside the office may report to it across the internet, which is a good reason to use a key.

## 10250 Kubelet
on: containers, cloud
also: Kubernetes node agent
attack: T1609, T1613, T1552.007
links: kubelet, kubernetes-api
more: kubernetes-service-account-token-theft, container-escape
source: Kubernetes, kubelet authentication and authorisation | https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/

The kubelet runs containers on each computer in a Kubernetes cluster. It takes orders on 10250.

If it allows anonymous requests, anyone can list the containers and run commands inside them, with no trace in the cluster's main audit log.

- Ask a node for /pods with no login. It should refuse.
- Check that anonymous-auth is false, and that the mode is Webhook.
- Close it to everything but the API servers and monitoring.

The API server uses it for logs and exec, and monitoring reads it every few seconds.

## 10256 Kubernetes kube-proxy health
on: network, containers, cloud
also: Kubernetes kube-proxy, kubernetes api
attack: T1046, T1613
links: kubernetes-api
source: Kubernetes, ports and protocols | https://kubernetes.io/docs/reference/networking/ports-and-protocols/

Kube-proxy answers "I am well" on 10256, so that a load balancer knows whether to send traffic to that computer.

It gives nothing away beyond a yes. It does prove that the address is a Kubernetes node, which tells an attacker where to look next.

- Allow it from the load balancer only.
- If it is open to the world, check 10250 on the same address at once.
- If it says no, look at the node before you look for an intruder.

Load balancers ask every few seconds.

## 10257 Kubernetes controller manager
on: network, containers, cloud
also: kubernetes api
attack: T1613, T1078.004
links: kubernetes-api
more: kubernetes-rbac-privilege-escalation
source: Kubernetes, ports and protocols | https://kubernetes.io/docs/reference/networking/ports-and-protocols/

The controller manager keeps a cluster the way it was asked to be. Its status page is on 10257.

It holds some of the strongest rights in the cluster. The port wants a login and shows only measurements, but it marks a control plane computer.

- Check it listens on 127.0.0.1 only.
- Look for anything but monitoring that connects.
- Guard its key file, which matters far more than the port.

In cloud clusters the provider runs it, and you will never see it.

## 10259 Kubernetes scheduler
on: network, containers, cloud
also: kube-scheduler, kubernetes api
attack: T1613
links: kubernetes-api
source: Kubernetes, ports and protocols | https://kubernetes.io/docs/reference/networking/ports-and-protocols/

The scheduler decides which computer runs each container. Its status page is on 10259.

There is little to steal, though its numbers show how big and how busy the cluster is. Someone who took over the scheduler's own account could choose where containers go, including next to a target.

- Read the scheduler's --bind-address. It should be 127.0.0.1.
- See that monitoring is the only thing reading it.
- Old clusters used 10251 with no login. Make sure it is gone.

It is seen only on computers you run as a control plane yourself.

## 10443 VPN and firewall pages
on: web, network
also: FortiGate SSL VPN, alternate HTTPS
attack: T1190, T1133, T1110
links: https-tls
more: vpn-account-abuse, credential-stuffing, authentication-bypass
source: CISA AA22-257A, Fortinet flaws used for ransom attacks | https://www.cisa.gov/news-events/cybersecurity-advisories/aa22-257a
source: SANS Internet Storm Center, port 10443 | https://isc.sans.edu/data/port/10443

Port 10443 is where many Fortinet firewalls put their VPN login, so that 443 stays free for other things.

Scanners know this well. Flaws in SSL VPNs have been one of the main ways in for ransomware and for spies, and stolen VPN logins are sold by the thousand.

- Check the firewall's software today, not next month.
- Require a second check for every VPN user, local accounts included.
- Look for new local users, and for logins from hosting companies.

Staff working from home sign in here every morning.

## 11211 Memcached
on: network, linux, cloud
proto: tcp, udp
also: memcache, memcached server
attack: T1498.002, T1213, T1190
links: memcached
more: session-hijacking
source: Cloudflare, memcached amplification | https://blog.cloudflare.com/memcrashed-major-amplification-attacks-from-port-11211/
source: memcached, protocol | https://docs.memcached.org/protocols/

Memcached holds bits of web pages and logins in memory to make sites faster. It listens on 11211.

It has no login. In 2018 open servers were used to throw 1.35 terabits a second at GitHub, because one small question brought back up to 51,000 times as much. The cache may also hold live sessions.

- Check that UDP is off. New versions have it off already.
- Tie it to 127.0.0.1 or a private address.
- Ask it for "stats" from outside. No answer is the right answer.

Only your own web servers should talk to it, very often.

## 11434 Ollama
on: linux, windows, cloud
also: large language model, LLM, local AI
attack: T1190, T1496.001, T1213
links: http
more: server-side-request-forgery, cryptojacking
source: Ollama, frequently asked questions | https://docs.ollama.com/faq

Ollama runs AI models on your own computer. Programs talk to it on 11434.

It has no login. It listens on your computer only, until somebody changes a setting to share it. Then strangers can use your graphics card, read the models, and make the server fetch things for them.

- Check OLLAMA_HOST. If it is 0.0.0.0, put a proxy with a login in front.
- Look for models you did not download.
- Keep it updated, since early versions had flaws that ran code.

On a developer's own computer it is normal and harmless.

## 11740 CODESYS 3
on: ot, network
also: CODESYS V3
attack: T0883, T0843, T0889, T0888
more: plc-logic-modification, engineering-workstation-compromise
source: CODESYS, ports of the control runtime | https://content.helpme-codesys.com/en/CODESYS%20Control/_rtsl_start_page.html
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

CODESYS version 3 programs controllers from many makers over 11740, and the three numbers after it.

The same software sits inside hundreds of products, so one flaw reaches them all. Version 3 can use logins and encryption, but they have to be turned on.

- Ask each maker whether CODESYS is inside.
- Turn on user management and encrypted communication.
- Block 11740 to 11743, and UDP 1740 to 1743, at the edge of the plant.

An engineer online with a controller keeps a connection open for hours.

## 15672 RabbitMQ management
on: network, linux
also: AMQP/RabbitMQ, RabbitMQ admin page
attack: T1078.001, T1110, T1213
links: amqp-rabbitmq, http
more: brute-force-and-password-guessing
source: RabbitMQ, management plugin | https://www.rabbitmq.com/docs/management

Port 15672 is the web page for running RabbitMQ: queues, users and messages.

Anyone with a login can read messages in the browser, add users and export every setting, password hashes included. guest/guest is the first thing people try.

- Open it from outside. It should not answer.
- Delete the guest user.
- Look for new users with the "administrator" tag.

Support staff look at it when a queue is stuck. Monitoring reads its API every minute.

## 16767 No known use
on: network, linux, windows
also: unassigned
attack: T1046
more: port-scanning-and-service-discovery
source: SANS Internet Storm Center, port 16767 | https://isc.sans.edu/data/port/16767

Port 16767 is not registered to anything, and no well-known program uses it.

It turns up in lists of scanned ports all the same. In December 2026 much of that came from a small number of addresses, some belonging to VPN companies. Nobody has published what they are looking for.

- Check that nothing of yours listens on it.
- If something does, treat it as an unknown program and find where it came from.
- Drop the rest without spending time on it.

A game, a file-sharing program or a container can land on any high number by chance.

## 16881 BitTorrent (Synology)
on: network
proto: tcp, udp
also: Download Station, torrent, peer to peer
attack: T1048
more: data-exfiltration
source: Synology, ports used by DSM | https://kb.synology.com/en-global/DSM/tutorial/What_network_ports_are_used_by_Synology_services

Synology storage boxes use 16881 to share files over BitTorrent.

Seeing it tells you two things: there is a storage box on the network, and somebody has set it downloading. The box may also have opened the port on the router by itself.

- If nothing of yours listens, the knocking is left over from an earlier user of the address.
- If a box answers, check whether it should be on this network at all.
- Look at its other pages, 5000 and 5001, which must not be reachable from outside.

At home, it is somebody's film collection.

## 17185 VxWorks debugging
on: ot, network
proto: udp
also: WDB, Wind DeBug, VxWorks
attack: T0883, T0888, T0816
more: port-scanning-and-service-discovery
source: CERT, VxWorks debugging flaw VU#362332 | https://www.kb.cert.org/vuls/id/362332
source: Nmap, wdb-version | https://nmap.org/nsedoc/scripts/wdb-version.html

VxWorks is a small operating system inside printers, controllers, phones and medical devices. UDP 17185 is its debugging door.

It was meant for the factory. Where it was left on, anyone can read and write the device's memory, passwords included, or restart it.

- Scan your own devices for UDP 17185, gently, and never on a live process.
- Ask the maker for an update that turns it off.
- Block it between networks in the meantime.

Nothing in daily use needs it.

## 18080 Monero and Spark
on: linux, network, web
also: Monero, Apache Spark history server, alternate HTTP
attack: T1496.001, T1213
links: http
more: cryptojacking
source: Monero, monerod reference | https://docs.getmonero.org/interacting/monerod-reference/
source: Apache Spark, monitoring | https://spark.apache.org/docs/latest/monitoring.html

Computers in the Monero currency network talk to each other on 18080. Apache Spark also shows its finished jobs there.

Monero is what most hidden miners dig for, because it runs on ordinary processors and hides who is paid. A server that speaks to that network deserves a look. Spark's page may give away file paths and settings.

- Find the program. xmrig or monerod on a work server settles it.
- Look at the processor. A miner uses nearly all of it, day and night.
- If it is Spark, put a login in front of the page.

Someone at home may run a Monero node quite legally.

## 18245 GE controllers (SRTP)
on: ot, network
also: GE-SRTP, Emerson PACSystems, GE Fanuc
attack: T0883, T0888, T0843, T0816
more: plc-logic-modification
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: CISA, Emerson PACSystems advisory | https://www.cisa.gov/news-events/ics-advisories/icsa-22-228-06

SRTP is how software talks to GE controllers, now sold by Emerson as PACSystems. It uses 18245.

The protocol says what the controller is and what it is doing. Many units also take commands to stop, or to accept a new program, with no more than a simple password.

- Check from outside that 18245 is closed.
- Turn the key switch to Run once the work is done.
- Look for any address that is not the engineering computer or a known screen.

Operator screens poll it all day, in a pattern that never changes.

## 20000 DNP3
on: ot, network
also: Distributed Network Protocol
attack: T0883, T1692.001, T0885, T0846
links: dnp3
more: unauthorised-control-commands-and-safety-system-manipulation
source: DNP Users Group | https://www.dnp.org/About/Overview-of-DNP3-Protocol

DNP3 links control rooms with substations, water pumps and pipelines, mostly in North America and Australia.

The basic version has no login. A stranger can read the state of a breaker, open it, or send false readings back. A secure version exists and is not widely used.

- Allow it only between the master station and its outstations.
- Look for commands (function codes 3 to 6) from a new address.
- Look for cold restart requests (13), which are rare in normal work.

Masters poll on a timer, and outstations send changes by themselves.

## 20256 Unitronics PCOM
on: ot, network
also: Unitronics Vision, PCOM
attack: T0883, T1694.001, T0843, T0829
more: plc-logic-modification, brute-force-and-password-guessing
source: CISA AA23-335A, attacks on Unitronics controllers | https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-335a
source: CISA, Unitronics controllers in water systems | https://www.cisa.gov/news-events/alerts/2023/11/28/exploitation-unitronics-plcs-used-water-and-wastewater-systems

Unitronics controllers, common in small water plants, are programmed over PCOM on 20256.

In November 2023 the CyberAv3ngers group walked into at least 75 of them in the United States. Those had the factory password, 1111, or none. The attackers replaced the program and left a message on the screen.

- Search your addresses for 20256 today, cellular ones included.
- Change the password, and move to software that forces you to.
- Keep a copy of the program somewhere the controller cannot reach.

Remote support firms connect here. Ask them to come through a VPN.

## 20547 ProConOS
on: ot, network
also: ProConOS, MULTIPROG, KW-Software
attack: T0883, T0843, T0888
more: plc-logic-modification
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: CISA, Phoenix Contact ProConOS advisory | https://www.cisa.gov/news-events/ics-advisories/icsa-22-172-04

ProConOS is the engine inside controllers from several makers. Engineering software reaches it on 20547.

Its protocol was written with no login, so a stranger who can connect can read the controller's details and load a program. The makers say it must be kept behind other protection.

- Find out which of your controllers use ProConOS. It is seldom on the label.
- Block 20547 between the plant and everything else.
- Compare the running program with your copy.

Only an engineering computer should connect, and only during work.

## 27017 MongoDB
on: linux, network
also: mongod
attack: T1190, T1213.006, T1485
links: mongodb
more: data-exfiltration, exposed-object-storage
source: MongoDB, security checklist | https://www.mongodb.com/docs/manual/administration/security-checklist/

MongoDB stores documents for websites and apps. Programs connect on 27017.

Old versions listened to the whole world with no password. From 2017 on, robots wiped tens of thousands of them and left a note asking for bitcoin. The note is usually a lie, and the data is gone.

- Check bindIp and authorization in mongod.conf.
- Look for a database called READ_ME_TO_RECOVER_YOUR_DATA or similar.
- Look for one address that reads every collection in turn.

Apps hold a pool of connections open. Members of a replica set talk to each other all the time.

## 30000-32767 Kubernetes NodePort
on: network, containers, cloud
also: Kubernetes NodePort services, kubernetes api
attack: T1190, T1133, T1613
links: kubernetes-api
more: port-scanning-and-service-discovery
source: Kubernetes, services and NodePort | https://kubernetes.io/docs/concepts/services-networking/service/#type-nodeport

When a team opens a Kubernetes service with NodePort, the cluster picks a number in this range and opens it on every computer it has.

It is easy to publish a database or a test page by accident, and it skips the web proxy in front. Because the number is random, nobody notices.

- List every NodePort with kubectl get services -A.
- Close the whole range on the outside firewall.
- Ask who owns each one, and use an ingress instead.

Load balancers in front of a cluster often use these ports on purpose.

## 31337 Back Orifice and jokes
on: network, windows, linux
proto: tcp, udp
also: Back Orifice, elite, eleet, leet
attack: T1571, T1095
more: c2-beaconing
source: IANA, eldim | https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml?search=31337
source: SANS Internet Storm Center, port 31337 | https://isc.sans.edu/data/port/31337

The digits 31337 spell "eleet" (elite) in old hacker writing. The Back Orifice trojan for Windows used it on UDP in 1998.

Back Orifice itself is a museum piece. The number lives on in hacking lessons, training labs and home-made back doors, because people enjoy the joke.

- See whether anything of yours listens here. Very little honest software does.
- If something does, find the program and when it arrived.
- Check whether that computer is a training lab before you raise the alarm.

Capture the flag games use it all the time. Old scanning tools also still try it by habit.

## 32892 No known use
on: network, linux, windows
also: unassigned
attack: T1046
more: port-scanning-and-service-discovery
source: SANS Internet Storm Center, port 32892 | https://isc.sans.edu/data/port/32892

Nothing is registered on 32892. It falls in the range Linux uses for its own outgoing connections.

It has been near the top of scan counts, and nobody has explained why. When this page was written, most of the traffic came from a few addresses, some belonging to VPN companies.

- Look at which computer it reaches, and whether that computer had just called out.
- If a program of yours listens here all the time, find out which one.
- Otherwise, no action is needed.

A late reply to a connection Linux opened a moment ago looks just like a scan.

## 34962-34964 PROFINET
on: network, ot
proto: udp, tcp
also: PROFINET IO, PNIO
attack: T0846, T0814, T0836
links: profinet
more: unauthorised-control-commands-and-safety-system-manipulation
source: PROFINET technology | https://www.profibus.com/profinet-technology

PROFINET joins controllers to drives, valves and sensors on a factory floor. These ports set up the link.

The fast values themselves travel below IP, where a firewall never sees them. A stranger on the same switch can rename a device or steal its connection, and the line stops.

- Keep PROFINET on switches that carry nothing else.
- Look for a new controller opening a connection to a device that has one.
- Watch for changed device names.

Devices exchange values many times a second, without a pause.

## 34980 EtherCAT
on: ot, network
proto: udp
also: Beckhoff
attack: T0846, T0814
more: unauthorised-control-commands-and-safety-system-manipulation
source: EtherCAT Technology Group | https://www.ethercat.org/en/technology.html
source: Shadowserver, exposed industrial systems | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/

EtherCAT moves robots and machine tools. It normally runs directly on the wire, and UDP 34980 is the version that can cross a network.

It is built for speed, not for strangers. There is no login, and late or false frames can stop a machine that people stand next to.

- Check that it never leaves the machine's own network.
- If you see it on an office network, find the cable that joins the two.
- Do not scan a live machine. Ask for a quiet time first.

Inside the machine it is one endless stream.

## 37810 Dahua recorders
on: network
proto: udp
also: Dahua, DHDiscover, CCTV
attack: T1498.002, T1046, T1190
more: authentication-bypass
source: Shadowserver, open DVR DHCPDiscover report | https://www.shadowserver.org/what-we-do/network-reporting/open-dvr-dhcpdiscover-report/
source: NVD, CVE-2021-33044 | https://nvd.nist.gov/vuln/detail/CVE-2021-33044

Dahua cameras and recorders use UDP 37810 to be found on a network. Many other brands are Dahua inside.

One small question brings back the model, the serial number and more, about 25 times larger. That makes it good for flooding others. The control port, 37777, has had flaws that skipped the login.

- Check your cameras from outside on 37777 and 37810.
- Update them, and turn off UPnP and the peer-to-peer cloud feature.
- Give cameras a network with no way out.

The recorder and its set-up tool use it inside the building.

## 44818 EtherNet/IP
on: ot, network
proto: tcp, udp
also: CIP, Allen-Bradley, Rockwell Automation
attack: T0883, T0888, T0843, T1692.001
links: ethernet-ip
more: plc-logic-modification, engineering-workstation-compromise
source: CISA AA26-097A, attacks on PLCs | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a
source: Nmap, enip-info | https://nmap.org/nsedoc/scripts/enip-info.html

Port 44818 is how Studio 5000 and operator screens talk to Rockwell and Allen-Bradley controllers.

It was at the centre of the 2026 attacks on US water and energy sites. Attackers used Rockwell's own software to download new logic and switch off alarms, with no malware needed. The port gives the model and serial number to anyone who asks.

- Search every address you own for 44818, cellular modems first.
- Turn the controller's key to Run, which blocks new programs.
- Compare the logic, add-on instructions included, with an offline copy.

Screens and data collectors read it all day. Program changes should match a work order.

## 47808 BACnet
on: ot, network
proto: udp
also: BACnet/IP, building automation
attack: T0883, T0888, T1692.001, T0836
links: bacnet-ip
more: unauthorised-control-commands-and-safety-system-manipulation
source: ASHRAE BACnet committee | https://bacnet.org/
source: Nmap, bacnet-info | https://nmap.org/nsedoc/scripts/bacnet-info.html

BACnet runs heating, cooling, lights and fire panels in large buildings. The number is BAC0 in hexadecimal.

It has no login. A stranger can list every device and room, and turn things on and off. In a data centre or a hospital, warm air is a serious fault.

- Check that UDP 47808 does not answer from outside.
- Look for "Who-Is" messages from a computer that is not the building server.
- Keep building systems apart from the office network, with a firewall between.

Building controllers call out to each other every few minutes.

## 49152-65535 Windows dynamic RPC
on: windows, network
also: RPC/DCOM Endpoint Mapper, ephemeral ports, DCOM
attack: T1021.003, T1047, T1569.002, T1053.005
links: rpc-dcom-endpoint-mapper, active-directory-certificate-services
more: windows-service-execution, scheduled-task-persistence
source: Microsoft, service overview and port requirements | https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements
source: RFC 6335, port number ranges | https://www.rfc-editor.org/rfc/rfc6335

Windows opens ports in this range as it needs them. After asking on 135, a program is told which one to use.

Remote commands, scheduled tasks and WMI all finish up here, so the interesting half of an attack is on a number you cannot predict. Any other program can also listen in this range.

- Start from port 135. The connection that follows it belongs to the same action.
- On a server, list what listens here and which service owns it.
- Limit the range by policy if a firewall has to sit in between.

Every ordinary outgoing connection also starts from this range, so most of what you see is just that.

## 50000 SAP and Db2
on: linux, windows, web
also: SAP NetWeaver, IBM Db2, Jenkins agents
attack: T1190, T1505.003, T1213.006
links: http
more: web-shell, insecure-deserialization
source: NVD, CVE-2025-31324 (SAP NetWeaver) | https://nvd.nist.gov/vuln/detail/CVE-2025-31324
source: CIS benchmark, Db2 default port | https://www.tenable.com/audits/items/CIS_IBM_DB2_10_v1.1.0_Level_1_OS_Linux.audit:fa148914682c9c6e5f98cdeff35bf360

Port 50000 is SAP NetWeaver's web page, the usual door of an IBM Db2 database, or where Jenkins agents check in.

All three sit at the heart of a company. A 2025 flaw let strangers upload files to SAP NetWeaver with no login, and web shells followed within days.

- Name the product. The three have nothing else in common.
- On SAP, look for new .jsp files in the irj folder.
- On Db2, allow only the application servers.

Inside a large company it is busy all day.

## 51413 BitTorrent (Transmission)
on: network, linux
proto: tcp, udp
also: Transmission, torrent, peer to peer
attack: T1048
more: data-exfiltration
source: Transmission, configuration | https://github.com/transmission/transmission/blob/main/docs/Editing-Configuration-Files.md

Port 51413 is where the Transmission program listens for other people sharing the same files.

It is one of the most seen numbers in scan counts, and almost none of it is an attack. If an address used to share files, others keep calling it long after.

- From outside with nothing listening: ignore it.
- From inside: find who runs Transmission. It is often on a storage box or a home server.
- Check that Transmission's own web page, on 9091, has a password.

People who share Linux images leave it open on purpose.

## 51820 WireGuard
on: network, linux, windows
proto: udp
also: wg, wg-quick
attack: T1572, T1133, T1078
links: wireguard
more: vpn-account-abuse
source: WireGuard, protocol | https://www.wireguard.com/protocol/

WireGuard is a small, fast VPN. It normally listens on UDP 51820.

It never answers a stranger, so a scan cannot find it. That also helps an intruder: a tunnel from one of your servers is easy to set up and hard to notice.

- Look for a wg interface on servers that should not have one.
- List the peers with wg show, and match each key to a person or a site.
- Look for steady UDP to one outside address, day and night.

Remote workers, home servers and services such as Tailscale use it all the time.

## 54321 H2O and smart gadgets
on: linux, web, network
proto: tcp, udp
also: H2O.ai, Xiaomi miIO, Back Orifice 2000
attack: T1190, T1046
links: http
more: port-scanning-and-service-discovery, authentication-bypass
source: H2O, starting H2O | https://docs.h2o.ai/h2o/latest-stable/h2o-docs/starting-h2o.html
source: SANS Internet Storm Center, port 54321 | https://isc.sans.edu/data/port/54321

Port 54321 is where H2O, a machine learning tool, shows its web page. On UDP, Xiaomi's smart home devices use it.

An H2O page with no login lets a visitor read files and run code. Older lists say 54321 means the Back Orifice 2000 trojan, from 1999, which is very unlikely now. It is also a number people pick because it is easy to type.

- See what is listening. Expect Java for H2O.
- Tie H2O to 127.0.0.1, or turn its login on.
- Keep smart plugs and vacuum cleaners on a guest network.

At home, a Xiaomi gadget is the likeliest answer.
