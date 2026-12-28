# On the network

reviewed: 2026-12-23

## arp-spoofing
attack: T1557.002
events: ref-network-telemetry-packet-capture-and-wireshark, ref-windows-windows-network-utilities-ipconfig-netstat-route-arp-and-nslookup
links: attack-on-path-attack, attack-dhcp-spoofing
source: MITRE ATT&CK, ARP Cache Poisoning | https://attack.mitre.org/techniques/T1557/002/
source: arpwatch, its manual | https://man.archlinux.org/man/arpwatch.8.en
source: Juniper, ARP spoofing and inspection | https://www.juniper.net/documentation/us/en/software/junos/security-services/topics/topic-map/understanding-and-using-dai.html

On a local network, computers ask "who has this address?" and believe whoever answers. The attacker answers for the router, so everybody's traffic comes to them first.

Nothing checks the answer, because ARP was designed for networks where everyone was trusted. The attacker can then read anything not encrypted, and change it on the way.

### Steps
who: me = Attacker | 10.0.4.66, on the same network | laptop
who: pc = Laptop | 10.0.4.23 | laptop
who: rt = Router | 10.0.4.1, the way out | router

me > pc: "I am the router"
A small unasked-for message pairs the router's address with the attacker's network card.
log: pc | arpwatch, in the system log | on the network
MESSAGE = flip flop 10.0.4.1 52:54:00:9a:1c:07 (00:1b:2c:3d:4e:5f) ! The router's address has moved to a different card. It should never do that.
then: Arpwatch is a small free program that remembers which card has which address.

me > rt: "I am the laptop"
The router is told the same kind of lie, so that the replies come back this way too.
log: rt | arpwatch, in the system log | on the network
MESSAGE = changed ethernet address 10.0.4.23 52:54:00:9a:1c:07 (a4:83:e7:10:22:9b) ! The same card again. One card now claims two addresses.

pc > me: Browse as usual
Pages load normally, because the attacker passes everything on.
quiet: The laptop notices nothing. Its own list of neighbours is the only thing that has changed.

### Check
- Run "arp -a" on the affected computer. Two addresses with the same card number is the attack.
- Ask the switch which port that card is plugged into, and go and look.
- List what crossed the network without encryption in that time, and change those passwords.

### Normal
Pairs of routers that back each other up do move an address between them, and new laptops bring new cards. Record the card numbers of your routers, so the check takes a second.

### Stop
- Turn on Dynamic ARP Inspection on your switches. It drops answers that do not match the addresses given out by DHCP.
- Encrypt everything, even inside the building.
- Keep guests and office computers on separate networks.

### Find
A computer's list of neighbours | arp -a | Windows | command | On Linux, "ip neigh".
Address changes | arpwatch messages in the system log | Linux | log | Look for "flip flop" and "changed ethernet address".
Unasked-for answers | arp.duplicate-address-detected | Network | command | A display filter for Wireshark.

## dhcp-spoofing
attack: T1557.003
events: ref-network-telemetry-zeek, ref-network-telemetry-packet-capture-and-wireshark
links: service-dhcp, port-67, attack-on-path-attack, attack-arp-spoofing
source: MITRE ATT&CK, DHCP Spoofing | https://attack.mitre.org/techniques/T1557/003/
source: Juniper, DHCP snooping | https://www.juniper.net/documentation/us/en/software/junos/dhcp/topics/topic-map/dhcp-snooping.html
source: Zeek, the DHCP log | https://docs.zeek.org/en/master/scripts/base/protocols/dhcp/main.zeek.html
source: Fox-IT, the same trick with IPv6 | https://blog.fox-it.com/2018/01/11/mitm6-compromising-ipv4-networks-via-ipv6/

When a computer joins a network it shouts for its settings, and takes the first reply. The attacker runs a false DHCP server and tries to answer first.

The settings include the way out and the address book (DNS). Whoever sets those decides where the computer's traffic goes.

### Steps
who: pc = Laptop | has just joined | laptop
who: me = Attacker | runs a false DHCP server | laptop
who: rt = Real DHCP server | 10.0.4.1 | router

pc > rt: "Can somebody give me an address?"
The question goes to everybody on the network, the attacker included.
quiet: This part is normal, and happens every time a computer starts.

me > pc: "Yes. Use me for DNS"
The false reply arrives first, with an ordinary address and a poisoned setting.
log: pc | Zeek dhcp.log | on the network
server_addr = 10.0.4.66 ! Your DHCP server is 10.0.4.1. This one is not yours.
client_addr = 10.0.4.23
mac = a4:83:e7:10:22:9b
assigned_addr = 10.0.4.150
msg_types = DISCOVER, OFFER, REQUEST, ACK

pc > me: Look up a website
Each lookup now goes to the attacker, who can answer truthfully or not.
log: pc | Zeek dns.log | on the network
id.orig_h = 10.0.4.150
id.resp_h = 10.0.4.66 ! A laptop is being used as a DNS server.
query = intranet.corp.example

### Check
- List every DHCP server that has answered in the last day. The number should match your network plan.
- Compare the DNS and router settings of an affected computer with those of its neighbour.
- Trace the false server's card number to a switch port.

### Normal
The usual culprit is somebody plugging in a home router by mistake. It does the same harm, and it is found in the same way.

### Stop
- Turn on DHCP snooping, and trust replies only from the port your server is on.
- Do the same for IPv6, or block DHCPv6 if you do not use it. Windows asks for it by default.
- Require a sign-in, using 802.1X, before a socket gives access to the network.

### Find
The settings a computer was given | ipconfig /all | Windows | command | Read the DHCP Server and DNS Servers lines.
On Linux | nmcli device show | Linux | command | Look for IP4.DNS and IP4.GATEWAY.
Servers that answer | nmap --script broadcast-dhcp-discover | Network | command | Asks for settings and shows who replied. Use it on your own network only.

## dns-cache-poisoning
events: ref-network-telemetry-zeek
links: service-dns, port-53, attack-on-path-attack
source: RFC 5452, making DNS harder to fool | https://www.rfc-editor.org/rfc/rfc5452.html
source: Cloudflare, SAD DNS explained | https://blog.cloudflare.com/sad-dns-explained/
source: Zeek, the DNS log | https://docs.zeek.org/en/master/scripts/base/protocols/dns/main.zeek.html

DNS servers remember answers for a while to save time. The attacker slips in a false one, and the server passes it on to everybody who asks.

The victims type the right name and go to the wrong place. One poisoned server misleads everyone who uses it, until the false answer expires.

### Steps
who: me = Attacker | can fake an address | laptop
who: dns = Your DNS server | remembers answers | db
who: real = Real name server | knows the truth | server
who: pc = Everybody else | trusts your server | user

me > dns: Ask for a name it does not know
Your server has to go and ask, and for a moment it is waiting for a reply.
quiet: One more question among millions.

me > dns: Flood it with false replies
Each guesses a secret number. If one is right and arrives before the real answer, it is believed.
log: dns | Zeek dns.log | on your network
query = bank.example
answers = 203.0.113.77 ! Not the bank's address. Compare it with an answer from another server.
trans_id = 41822 ! The secret number. A flood of replies with every possible value is the attack.

pc > dns: "Where is bank.example?"
The false answer is handed out as if it were true.
log: dns | Zeek dns.log | on your network
id.orig_h = 10.0.4.23
answers = 203.0.113.77
rejected = F ! To the person asking, it looks fine.

### Check
- Ask the same question of a DNS server elsewhere, and compare the answers.
- Look for a burst of replies from one address with changing numbers.
- Clear the server's memory, then find everyone who was given the false answer.

### Normal
Large websites give different answers in different places, and change them often. A strange address owned by the same company is nothing to worry about.

### Stop
- Turn on DNSSEC checking, which proves that an answer came from the owner of the name.
- Keep the DNS server up to date, and let it use random ports. Together with the secret number, that makes guessing very slow.
- Answer only your own network. Strangers should not be able to ask your server anything.

### Find
Is an answer signed? | dig +dnssec bank.example | Linux | command | "ad" in the flags means it was checked and is good.
Empty the memory | Clear-DnsServerCache | Windows | command | For a Windows DNS server. For one computer, "ipconfig /flushdns".
See what is remembered | Show-DnsServerCache | Windows | command | Save a copy before you clear it.

## dns-tunnelling
was: tech-t1071-004
attack: T1071.004, T1572
events: ref-network-telemetry-zeek, sysmon-22
links: service-dns, port-53, attack-c2-beaconing, attack-data-exfiltration
source: MITRE ATT&CK, DNS as a command channel | https://attack.mitre.org/techniques/T1071/004/
source: iodine, a tunnelling tool | https://code.kryo.se/iodine/
source: Zeek, the DNS log | https://docs.zeek.org/en/master/scripts/base/protocols/dns/main.zeek.html

Data is hidden inside DNS lookups. The attacker owns a domain, so every question about it ends up at their server, along with whatever was written into the name.

DNS is allowed nearly everywhere, even on networks that block everything else. The traffic never goes straight to the attacker: your own DNS server delivers it.

### Steps
who: pc = Infected laptop | cannot reach the internet | laptop
who: dns = Your DNS server | passes questions on | server
who: me = Attacker's name server | owns t.example | cloud

pc > dns: Look up a very long name
The first part of the name is not a name at all. It is a piece of a stolen file.
log: dns | Zeek dns.log | on your network
id.orig_h = 10.0.4.23
query = 0ibbz82mlq4xtynf5dc7hwqpa3keu9rvsj1og6.t.example ! Long and random. People do not make names like this.
qtype_name = TXT ! A kind of record that can carry a lot of text back.

dns > me: Pass the question on
That is its job. It asks the server that looks after t.example, which is the attacker's.
quiet: Your firewall sees only its own DNS server, doing what it always does.

me > pc: Hide an order in the answer
The reply carries the next command.
log: dns | Zeek dns.log | on your network
answers = TXT 32 aGVsbG8gd29ybGQgZnJvbSB0aGUgcw== ! Encoded text, not a setting for an email or a website.
rcode_name = NOERROR
then: One of these means nothing. Thousands an hour to one domain is a tunnel.

### Check
- Count the different names looked up under each domain. A tunnel makes a new one every time.
- See how old the domain is, and whether anybody else in the company uses it.
- Find the program that is asking, with Sysmon event 22 on that computer.

### Normal
Antivirus products, spam filters and content networks also use long, odd names. There are only a few such domains, and many of your computers will be using them.

### Stop
- Make every computer use your own DNS server, and block port 53 to anywhere else.
- Use a DNS filter that blocks new and unknown domains.
- Alert on the number of different names per domain, not on single lookups.

### Find
Lookups by program | Sysmon log, event 22 | Windows | log | Names the program that asked.
Lookups across the network | dns.log, sorted by length of query | Network | log | Anything over about 50 characters deserves a look.
Lookups on a Windows DNS server | DNS Server log, Analytical | Windows | log | Off by default. It is busy, so turn it on with care.

## llmnr-nbt-ns-poisoning
attack: T1557.001
tools: Responder, Inveigh
events: sysmon-3, evt-4624
links: service-llmnr, service-netbios, service-mdns, port-5355, port-137, attack-ntlm-relay
source: Responder, its own description | https://github.com/lgandx/Responder
source: MITRE ATT&CK, name resolution poisoning | https://attack.mitre.org/techniques/T1557/001/
source: Microsoft, turning off the old name lookups | https://techcommunity.microsoft.com/blog/networkingblog/aligning-on-mdns-ramping-down-netbios-name-resolution-and-llmnr/3290816
source: Zeek, the DNS log | https://docs.zeek.org/en/master/scripts/base/protocols/dns/main.zeek.html

When Windows cannot find a computer by name, it asks everybody nearby. The attacker says "that's me", and the victim's computer tries to sign in to them.

All it takes is a typing mistake in a shared folder's name. The attacker gets a scrambled copy of the person's password, which can be guessed offline or passed on to another server.

### Steps
who: you = j.smith's laptop | mistypes a server name | laptop
who: dns = DNS server | knows the real names | server
who: me = Attacker | listening nearby | laptop

you > dns: "Where is \\filesrv?"
The server is really called fileserv, so there is no such name.
log: dns | Zeek dns.log | on the network
query = filesrv.corp.example
rcode_name = NXDOMAIN ! No such name. A typing mistake, and the start of the trouble.

you > me: "Does anyone know filesrv?"
Windows falls back on an older way, and asks the whole network.
log: me | Zeek dns.log | on the network
id.orig_h = 10.0.4.23
id.resp_p = 5355 ! This port is LLMNR, the "ask everyone" way.
query = filesrv

me > you: "That's me"
The tool Responder answers yes to every name it hears.
log: me | Zeek dns.log | on the network
id.resp_p = 5355
answers = 10.0.4.66 ! No server of yours has this address. The name does not exist, so any answer is a lie.

you > me: Sign in, without asking
Windows offers the person's password in scrambled form.
log: you | Sysmon log, event 3 | on the laptop
Image = System
User = NT AUTHORITY\SYSTEM
DestinationIp = 10.0.4.66 ! File sharing with another desk's computer, not with a server.
DestinationPort = 445

### Check
- Look up a made-up name, such as qzx-test, from a quiet corner of the network. If anybody answers, you have found the attacker.
- List every computer that connected to that address on ports 445 or 80. Those people need new passwords.
- See whether those accounts then signed in somewhere new.

### Normal
Windows sends these questions all day long. The questions are normal, and it is the answers that matter.

### Stop
- Turn off LLMNR with Group Policy ("Turn off multicast name resolution"), and NetBIOS over TCP/IP too.
- Require SMB signing, so a captured sign-in cannot be passed on.
- Use long passwords, which take far too long to guess from the scrambled copy.

### Find
Is LLMNR off? | HKLM\SOFTWARE\Policies\Microsoft\Windows NT\DNSClient\EnableMulticast | Windows | registry | 0 means off. If it is missing, LLMNR is on.
Questions and answers | udp.port == 5355 or udp.port == 137 | Network | command | A display filter for Wireshark. Any answer needs explaining.

## on-path-attack
attack: T1557, T1040
events: ref-network-telemetry-zeek, ref-network-telemetry-packet-capture-and-wireshark
links: attack-arp-spoofing, attack-dhcp-spoofing, attack-evil-twin, service-https-tls
source: MITRE ATT&CK, Adversary-in-the-Middle | https://attack.mitre.org/techniques/T1557/
source: MITRE CAPEC, adversary in the middle | https://capec.mitre.org/data/definitions/94.html
source: Zeek, the TLS log | https://docs.zeek.org/en/master/scripts/base/protocols/ssl/main.zeek.html

The attacker sits between two computers that are talking, passing messages along. They can read them, and sometimes change them. It used to be called "man in the middle".

Getting there is a different trick each time: a false answer on the local network, a false Wi-Fi network, or a changed route. What happens next is much the same.

### Steps
who: pc = Your laptop | thinks it has a direct line | laptop
who: me = Attacker | in the middle | user
who: web = Website | sees a normal visitor | globe

pc > me: "Hello, website"
The traffic is on its way through the attacker already.
quiet: How they got there leaves its own signs. See ARP spoofing, DHCP spoofing and Evil Twin.

me > pc: Show a home-made certificate
To read encrypted traffic, the attacker must pretend to be the website. They cannot get a real certificate for its name.
log: pc | Zeek ssl.log | on your network
server_name = mail.corp.example
issuer = CN=mail.corp.example ! It signed itself. A real one is issued by a known authority.
validation_status = self signed certificate ! The clearest thing to look for.

pc > pc: A full-page warning
The browser says the connection is not private. If the person clicks through, the attacker can read everything.
quiet: The click is not logged. Ask the person, kindly, what they saw.

me > web: Pass it on
The website gets the same request, now from the attacker's address.
log: web | nginx access log | on the website
remote_addr = 203.0.113.18 ! Many different people, all from one new address.
request = POST /login HTTP/1.1
status = 200

### Check
- Open the site from another network and compare the two certificates.
- Trace the route from the affected computer. The first stop should be your router.
- Change any password used in that time, and end the sessions.

### Normal
Many companies open encrypted traffic on purpose, to check it for malware. The issuer is then your own company's authority, on every computer.

### Stop
- Use HTTPS everywhere, with HSTS, which removes the button for clicking past the warning.
- Use sign-ins that are tied to the real address, such as passkeys.
- Protect the local network, as that is where most of these begin.

### Find
The certificate a site is showing | openssl s_client -connect mail.corp.example:443 -servername mail.corp.example | Linux | command | Read the issuer line.
Bad certificates across the network | ssl.log, where validation_status is not "ok" | Network | log | The same names every day are old equipment. New ones matter.

## port-scanning-and-service-discovery
attack: T1046
tools: Nmap, Masscan, RustScan
events: ref-network-telemetry-zeek, sysmon-3, evt-4661, evt-5157
links: attack-smb-and-admin-share-lateral-movement, attack-snmp-abuse
source: Nmap, how each scan works | https://nmap.org/book/man-port-scanning-techniques.html
source: MITRE ATT&CK, Network Service Discovery | https://attack.mitre.org/techniques/T1046/
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

The attacker tries many doors on many computers to see which are open. Each open port tells them which program is listening behind it.

From the internet it never stops, and means little. From inside your own network, it usually means that somebody has got in and is looking around.

### Steps
who: me = Attacker | on j.smith's laptop | laptop
who: net = Your network | 254 addresses | switch
who: srv = Server | has an open door | server

me > net: Knock on every address
One short message goes to port 445 at each address, asking to connect.
log: net | Zeek conn.log
id.orig_h = 10.0.4.23 ! One laptop.
id.resp_h = 10.0.8.1, .2, .3 and so on ! Every address in order.
id.resp_p = 445
conn_state = S0 ! Asked, and nobody answered. Hundreds of these in a minute is a scan.

srv > me: "Yes?"
The server answers, so the attacker knows it is there. Many scanners hang up at once.
log: srv | Zeek conn.log | on your network
id.resp_h = 10.0.8.12
conn_state = RSTO ! Connected, then cut off by the caller.
orig_bytes = 0 ! Nothing was sent. They only wanted to know that the door opens.

me > srv: Ask what is running
A few more messages find out the program and its version.
quiet: Some programs log a strange first message or a failed sign-in at this point. Look at the server's own logs for the same minute.

### Check
- Find the computer that is scanning, and the program doing it. Then find out how that program got there.
- List the ones that answered. Those are what the attacker will try next.
- See if the same account signed in to any of them within the hour.

### Normal
Vulnerability scanners, monitoring and inventory tools do exactly this, on purpose. Write down their addresses, and be strict about everything else.

### Stop
- Divide the network, so that an office computer cannot reach every server.
- Use the firewall on each computer to refuse connections from its neighbours.
- Put a decoy on an unused address. Nobody has a reason to touch it, so any visit is worth an alert.

### Find
One address, many doors | conn.log, counting different id.resp_h for each id.orig_h | Network | log | More than about 100 in five minutes is unusual for a laptop.
Refused connections | Security log, event 5157 | Windows | log | Needs auditing for the Windows filtering platform. Busy.
Your own open doors | nmap -sV 10.0.8.0/24 | Network | command | Scan your own network before someone else does, and only with permission.

## c2-beaconing
was: tech-t1071
attack: T1071.001, T1573
tools: *Cobalt Strike, Sliver, Havoc, Mythic
events: ref-network-telemetry-zeek, sysmon-3, sysmon-22, sysmon-17, evt-5156
links: attack-dns-tunnelling, attack-process-injection, attack-data-exfiltration, service-https-tls
source: MITRE ATT&CK, web traffic as a command channel | https://attack.mitre.org/techniques/T1071/001/
source: MITRE ATT&CK, Cobalt Strike | https://attack.mitre.org/software/S0154/
source: Active Countermeasures, RITA | https://www.activecountermeasures.com/free-tools/rita/
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

An infected computer calls the attacker's server at regular times to ask "anything for me?". Most of the time the answer is no.

The call goes outwards, on the same port as ordinary web browsing, so the firewall lets it through. It is encrypted too. What gives it away is the rhythm.

### Steps
who: pc = Infected laptop | calls every minute | laptop
who: c2 = Attacker's server | gives the orders | server
who: me = Attacker | types when they like | user

pc > c2: "Anything for me?"
A small, encrypted message goes out.
log: pc | Zeek ssl.log | on your network
id.orig_h = 10.0.4.23
server_name = static-assets.example ! A dull name. Who owns it, and since when?
version = TLSv12

c2 > pc: "No. Try again later"
The laptop sleeps for a minute, give or take a few seconds, and asks again.
log: pc | Zeek conn.log | on your network
id.resp_h = 198.51.100.44
orig_bytes = 512 ! The same size
resp_bytes = 240 ! every time,
duration = 0.21 ! all day and all night.
then: People browse in bursts, and go home. A program does not.

me > c2: Leave an order
When the attacker comes back to work, the next call collects it.
quiet: This happens between the attacker and their own server.

c2 > pc: "Run this"
The answer is suddenly bigger, and something happens on the laptop.
log: pc | Zeek conn.log | on your network
id.resp_h = 198.51.100.44
resp_bytes = 318204 ! A sudden jump. Look at which programs started on the laptop in the same second.

### Check
- Plot the times of the calls. Even gaps through the night are the sign.
- Find the program making them, with Sysmon event 3, and ask if it should be talking to the internet at all.
- See how many of your computers use that address. Few is worse than many.

### Normal
Update checkers, chat apps and monitoring agents call home on a timer as well. They go to well-known names, and most of your computers have them.

### Stop
- Send all web traffic through a proxy, and block new and uncategorised names.
- Do not let servers reach the internet unless they need to.
- Use an endpoint tool, as a careful attacker can hide the rhythm but must still run something.

### Find
Regular calls | RITA, run over a day of Zeek logs | Network | command | A free tool that scores each pair of addresses by how regular they are.
Which program | Sysmon log, event 3 | Windows | log | Search for the address.
Named pipes | Sysmon log, events 17 and 18 | Windows | log | Some tools pass orders between computers this way, without using the internet.

## vlan-hopping
attack: T1599
tools: Yersinia
events: ref-network-telemetry-zeek, ref-network-telemetry-packet-capture-and-wireshark
links: attack-arp-spoofing
source: Scapy, a VLAN hopping example | https://scapy.readthedocs.io/en/latest/usage.html
source: Juniper, bridging and VLANs | https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/topic-map/bridging-and-vlans.html
source: Kali, what Yersinia can do | https://www.kali.org/tools/yersinia/
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

VLANs split one physical network into several separate ones, so that guests cannot reach the servers. The attacker gets their traffic across the line without going through the firewall.

People rely on VLANs to keep things apart. If a switch is left on its default settings, that wall may have a gap in it.

### Steps
who: me = Attacker | plugged in as a guest | laptop
who: sw1 = Switch | the socket in the wall | switch
who: sw2 = Next switch | carries every VLAN | switch
who: srv = Server | in a VLAN of its own | server

me > sw1: Write two labels on one message
Each VLAN has a number, written on the message like a label. The attacker writes "1", and under it "20".
log: sw1 | Zeek conn.log | on the network
vlan = 1
inner_vlan = 20 ! A second label under the first. An office computer never sends this.

sw1 > sw2: Take off the first label
VLAN 1 is the one this link sends without a label, so the switch removes it and passes the rest on.
quiet: The switch is following its rules. It does not look underneath.

sw2 > srv: Read the second label, and deliver
The next switch sees "20" and hands the message to the server.
quiet: Replies cannot come back this way, so it is good only for sending a blow, not for a conversation.

me > sw1: Or pretend to be a switch
Some switches will agree to a link carrying every VLAN, if the other side asks for one. Tools such as Yersinia do the asking.
quiet: The switch may log that a port has become a "trunk". On a socket for people, that is the alarm.

### Check
- List the ports that carry several VLANs. Each one should lead to another switch or an access point.
- Look for messages with two labels, using a capture on the link between switches.
- Compare the switch's settings with your last good copy.

### Normal
Internet providers use double labels on purpose, on links between their own equipment. Your office has no reason to.

### Stop
- Set every wall socket to "access" by hand, and turn off automatic trunking.
- Use a VLAN number for unlabelled traffic that nothing else uses. Never leave it on 1.
- Switch off sockets nobody uses.

### Find
Double labels | eth.type == 0x8100 and vlan.etype == 0x8100 | Network | command | A display filter for Wireshark.
Ports that carry everything | show interfaces trunk | Network | command | On Cisco switches. Other makers have their own wording.

## smb-and-admin-share-lateral-movement
was: tech-t1021-002
attack: T1021.002
tools: PsExec, NetExec
events: evt-4624, evt-4648, evt-5140, evt-7045, sysmon-17
links: service-smb, port-445, attack-windows-service-execution, attack-pass-the-hash
source: MITRE ATT&CK, SMB/Windows Admin Shares | https://attack.mitre.org/techniques/T1021/002/
source: Microsoft, keeping SMB traffic apart | https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-secure-traffic
source: Microsoft, event 4648 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4648
source: Microsoft, event 5145 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-5145

Windows shares its whole disk with administrators over the network, through hidden folders called C$ and ADMIN$. With one stolen administrator password, the attacker goes from computer to computer.

It is how one infected laptop becomes a hundred. It uses nothing but a normal Windows feature and a valid login, so nothing is "broken into".

### Steps
who: pc1 = First laptop | already taken over | laptop
who: pc2 = Another computer | same admin password | server
who: pc3 = And the next | and so on | server

pc1 > pc2: Sign in with another person's name
The attacker is working as j.smith, and uses an administrator's password.
log: pc1 | Security log, event 4648 | on the first laptop
Account Name = j.smith, then adm.wong ! Two names in one record: who asked, and whose password was used.
Target Server Name = PC-0217
Process Name = C:\Windows\System32\net.exe

pc2 > pc2: Let them in
The password is right.
log: pc2 | Security log, event 4624 | on the second computer
Logon Type = 3 ! Over the network.
Account Name = adm.wong
Source Network Address = 10.0.4.23 ! One desk's computer signing in to another. That is rare in most offices.
Elevated Token = Yes ! With administrator rights.

pc1 > pc2: Copy a program to the hidden share
C$ is the whole of the disk.
log: pc2 | Security log, event 5145 | on the second computer
Share Name = \\*\C$
Relative Target Name = Windows\Temp\hlp.exe ! A program, in a Temp folder, from another person's desk.
Accesses = WriteData (or AddFile)

pc2 > pc3: Do it all again
They run the program, collect any passwords on this computer, and move on.
quiet: How it is started leaves its own records: a service (7045), a scheduled task (4698) or WMI.

### Check
- Draw the path. Take each computer's 4624 records of type 3, and join the addresses.
- Find the first computer in the chain, because that is where they got in.
- Reset the account that was used, and look for it in every other computer's logs.

### Normal
Management tools, backups and vulnerability scanners sign in to many computers this way. They come from a few known servers, never from someone's desk.

### Stop
- Block port 445 between office computers with the Windows firewall. They have no reason to share files with each other.
- Give each computer its own local administrator password, using Windows LAPS.
- Bar administrators of servers from signing in to laptops at all.

### Find
Sign-ins over the network | Security log, event 4624, type 3 | Windows | log | Keep the ones where Source Network Address is an office computer.
Hidden shares being used | Security log, event 5140 | Windows | log | Look for C$ and ADMIN$. Needs file share auditing.
Files from the drop | C:\Windows\Temp and C:\Windows | Windows | path | Look for new programs made at the same minute as the sign-in.

## rdp-abuse-and-session-hijacking
was: tech-t1021-001
attack: T1021.001, T1563.002
tools: tscon
events: rdp-1149, rdp-4778, evt-4624, evt-4625, sysmon-24, evt-4825, rdp-21, rdp-1024
links: service-rdp, port-3389, artefact-saved-rdp-credentials
source: MITRE ATT&CK, Remote Desktop Protocol | https://attack.mitre.org/techniques/T1021/001/
source: MITRE ATT&CK, RDP Hijacking | https://attack.mitre.org/techniques/T1563/002/
source: Microsoft, tscon | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tscon
source: Ponder the Bits, what each RDP event means | https://ponderthebits.com/2018/02/windows-rdp-related-event-logs-identification-tracking-and-investigation/
source: Microsoft, event 4778 | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4778

Remote Desktop shows you another computer's screen and lets you use it. The attacker signs in the same way, or takes over a session somebody left open.

It looks just like an administrator at work. If an administrator only closes the window, without signing out, their session keeps waiting for somebody to pick it up.

### Steps
who: me = Attacker | has one stolen login | laptop
who: srv = Server | several people use it | server
who: adm = Administrator's session | left open since Friday | user

me > srv: Sign in from outside
The server faces the internet, and the password was guessed or bought.
log: srv | Security log, event 4624
Logon Type = 10 ! Remote Desktop.
Account Name = svc_scan ! An account for a program. It should never see a desktop.
Source Network Address = 203.0.113.140 ! From the internet.

me > srv: See who else is signed in
A built-in command lists the sessions. One belongs to an administrator and says "Disc", for disconnected.
quiet: Unless commands are being recorded, looking leaves nothing.

me > adm: Take over that session
Windows has a tool for this, tscon. Run as SYSTEM, it does not ask for the other person's password.
log: srv | Security log, event 4688
Process Command Line = tscon.exe 2 /dest:rdp-tcp#14 ! "Show me session 2." Hardly anyone types this by hand.
Creator Process Name = C:\Windows\System32\services.exe ! Started as a service, to get SYSTEM rights.

adm > me: Friday's desktop appears
Their open windows and their access are all there, and no password was needed.
log: srv | Security log, event 4778
Account Name = adm.wong
Session Name = RDP-Tcp#14
Client Name = DESKTOP-7QK2 ! Not the administrator's computer.
Client Address = 203.0.113.140 ! The same address as the first sign-in.

### Check
- Match each sign-in to a person, and ask them. A phone call takes two minutes.
- Compare Client Name with the computers you own. Attackers often forget to change theirs.
- Look at what was started in the session, from sign-in to sign-out.

### Normal
Administrators and people working from home use this every day. Learn which accounts, from which addresses, to which servers.

### Stop
- Never put Remote Desktop straight onto the internet. Use a VPN or a gateway, with a second factor.
- Sign out sessions that have been disconnected for an hour, using Group Policy.
- Turn on Network Level Authentication, so that nobody sees the sign-in screen without a valid login.

### Find
Who connected | Microsoft-Windows-TerminalServices-LocalSessionManager/Operational, events 21, 24 and 25 | Windows | log | On by default. 21 is a sign-in, 24 a disconnect and 25 a return.
Where this computer connected to | HKCU\Software\Microsoft\Terminal Server Client\Servers | Windows | registry | The servers a person has visited from here.
Sessions open now | quser | Windows | command | Add /server:NAME to ask another computer.

## ssh-abuse
attack: T1021.004, T1572
events: ref-linux-journalctl-and-linux-logging, ref-network-telemetry-zeek
links: service-ssh, port-22, attack-ssh-authorized-keys-persistence, artefact-ssh-agent-sockets-and-forwarded-identities, artefact-ssh-private-keys
source: MITRE ATT&CK, SSH | https://attack.mitre.org/techniques/T1021/004/
source: OpenBSD manual, ssh | https://man.openbsd.org/ssh
source: OpenBSD manual, ssh-agent | https://man.openbsd.org/ssh-agent
source: Zeek, the SSH log | https://docs.zeek.org/en/master/scripts/base/protocols/ssh/main.zeek.html

SSH is how people run Linux servers from afar. The attacker uses a stolen password or key to sign in, then uses that server to reach others.

Everything inside it is encrypted, so the network sees only that a connection was made. SSH can also carry other traffic, which makes it a handy tunnel through your firewall.

### Steps
who: me = Attacker | has a stolen key | laptop
who: s1 = First server | faces the internet | server
who: s2 = Second server | only reachable from inside | server

me > s1: Sign in
The key was left in a code repository or on a laptop.
log: s1 | systemd journal | on the first server
SYSLOG_IDENTIFIER = sshd
MESSAGE = Accepted publickey for deploy from 198.51.100.21 port 60112 ssh2: RSA SHA256:mV3u...8Zc ! A deployment account, from an address you do not know.

me > s1: Look for more keys
Private keys, the history of commands, and the list of servers this account has visited.
quiet: Reading files is not logged unless you have asked for it with an audit rule.

s1 > s2: Go one step further
If an administrator is signed in with agent forwarding on, the attacker can borrow their key without ever seeing it.
log: s2 | systemd journal | on the second server
SYSLOG_IDENTIFIER = sshd
MESSAGE = Accepted publickey for root from 10.0.9.5 port 38810 ssh2: ED25519 SHA256:q7Zt...x0E ! The administrator's own key, but coming from the web server instead of from their desk.

me > s2: Dig a tunnel
SSH can pass any other traffic along. Now a database that was never on the internet can be reached from the attacker's sofa.
log: s1 | Zeek ssh.log | on your network
id.orig_h = 198.51.100.21
auth_success = T
client = SSH-2.0-libssh_0.10.6 ! Sign-ins by hand usually show OpenSSH or PuTTY. This is a library, used by tools.
then: Look at the same connection in conn.log. Hours long, with a lot of data, is a tunnel or a copy.

### Check
- Match the fingerprint to a person, then ask where they were.
- Follow the sign-ins from server to server, by address and time.
- Replace the stolen key everywhere it is trusted, not only on the server where you noticed it.

### Normal
Setup tools sign in to every server, many times a day, with one key and from one address. People come from the office or the VPN.

### Stop
- Let SSH in from the VPN or one well-guarded server only, never from the whole internet.
- Turn off password sign-in, and put a passphrase on every key.
- Use "ssh -J" to hop between servers instead of agent forwarding.

### Find
Sign-ins | journalctl -u ssh or -u sshd | Linux | command | Older systems write to /var/log/auth.log or /var/log/secure.
Where an account has been | ~/.ssh/known_hosts and ~/.ssh/config | Linux | path | The attacker reads these too.
Tunnels open now | ss -tnp | Linux | command | Look for connections owned by sshd to addresses that are not people.

## vpn-account-abuse
attack: T1133, T1078
events: evt-4625, evt-4624, evt-6272
links: service-ike-ipsec, service-openvpn, service-wireguard, service-radius, attack-credential-stuffing, attack-ransomware
source: NCSC, virtual private networks | https://www.ncsc.gov.uk/collection/device-security-guidance/infrastructure/virtual-private-networks
source: MITRE ATT&CK, External Remote Services | https://attack.mitre.org/techniques/T1133/
source: Ultimate Windows Security, event 6272 | https://www.ultimatewindowssecurity.com/securitylog/encyclopedia/event.aspx?eventid=6272

A VPN gives people at home a way into the office network. With a stolen username and password, the attacker walks in as one of them.

Once connected, their computer is inside, past the firewall. Many break-ins that end in ransomware began with one VPN account that had no second factor.

### Steps
who: me = Attacker | has r.lopez's password | laptop
who: vpn = VPN gateway | the front door | firewall
who: chk = RADIUS server | checks passwords | lock
who: net = Inside | the office network | switch

me > vpn: Connect as r.lopez
The password came from an old breach, or a phishing page.
quiet: The gateway keeps its own log, and each maker words it differently. Send it to your central logs.

vpn > chk: "Is this right?"
The gateway asks a server inside. Windows calls this service Network Policy Server.
log: chk | Security log, event 6272 | on the RADIUS server
Account Name = CORP\r.lopez
Calling Station Identifier = 203.0.113.55 ! Where the person is calling from. Not their home, and not their country.
NAS IPv4 Address = 10.0.0.2 ! The VPN gateway.
then: The event says that access was granted. Its twin for a refusal is 6273.

vpn > me: "Welcome. You are 10.0.50.31"
The attacker's laptop now has an address inside.
quiet: Note this address and time. From here on, it is the only name they have.

me > net: Look around
The first thing a stranger does is what the real person never does.
log: net | Zeek conn.log | on your network
id.orig_h = 10.0.50.31 ! The address the VPN handed out.
id.resp_p = 445 ! File sharing, tried on hundreds of computers within minutes.
conn_state = REJ

### Check
- Ask the person whether that was them, by phone and not by email.
- Look for the same account connected twice, or from two countries in a day.
- Find everything the inside address did, from the moment it was given out until it was let go.

### Normal
People travel, and phone networks can make them seem to be in another city. The computer's name and the working hours usually still match.

### Stop
- Require a second factor for everybody, with no exceptions for suppliers or old accounts.
- Ask for a certificate from the computer as well as a password from the person. A stolen password is then not enough.
- Patch the gateway at once when a fix comes out, as attackers go for these first.

### Find
Connections allowed and refused | Security log, events 6272 and 6273 | Windows | log | On the server that runs Network Policy Server.
Session lists | Your VPN gateway's own log | Network | log | You need the account, both addresses, the start and the end.
Accounts nobody uses | Get-ADUser -Filter * -Properties LastLogonDate | Windows | command | Remove VPN rights from anyone who has not signed in for months.
