# Network

reviewed: 2026-12-24

## dns
ports: 53
also: Domain Name System, name resolution, BIND, resolver, NXDOMAIN
attack: T1071.004, T1572, T1557, T1584.002
events: sysmon-22, ref-network-telemetry-zeek
links: attack-dns-tunnelling, attack-dns-cache-poisoning, service-encrypted-dns, fundamentals-browser-dns
source: RFC 1034, how names work | https://www.rfc-editor.org/rfc/rfc1034
source: RFC 1035, its messages | https://www.rfc-editor.org/rfc/rfc1035
source: Microsoft, DNS server logging | https://learn.microsoft.com/en-us/windows-server/networking/dns/dns-logging-and-diagnostics
source: Zeek, the DNS log | https://docs.zeek.org/en/master/scripts/base/protocols/dns/main.zeek.html

DNS turns a name, such as example.com, into the address that a computer needs. Almost everything you do online starts with one of these questions.

It leaves a diary of every place a computer meant to visit, malware included. It is nearly always let through firewalls, so attackers also hide messages inside the names.

### Steps
who: you = Your computer | wants example.com | laptop
who: res = Your DNS server | remembers answers | server
who: net = The internet's DNS | knows its own names | globe

you > res: "Where is www.example.com?"
A small question, usually one packet, with no encryption.
log: res | Zeek dns.log | on your network
id.orig_h = 10.0.4.12
query = www.example.com ~ 4d5a9000030000.f1.cdn-sync.example ! Not a word that a person would type. Data is being carried out inside the name.
qtype_name = A ~ TXT ! Free text. Handy for sending orders back.

res > net: "Do you know?"
If your server has not been asked lately, it works down the name from the right: example.com first, then www.
quiet: Your server asks on everybody's behalf, so the outside world sees only its address. ~ A computer that skips your server and asks the internet itself is avoiding your log. Block it, and see which one complains.

res > you: "It is at 192.0.2.44"
The answer says how long it may be remembered.
log: res | Zeek dns.log | on your network
answers = 192.0.2.44 ~ 10.0.0.1 ! A public name that points inside your own network. A web page can use this to reach your router.
rcode_name = NOERROR ~ NXDOMAIN ! "No such name." Hundreds in a row is malware looking for a server that has not been set up yet.

### Check
- Sort the names by length, and read the longest hundred.
- Count how many different names were asked for under each domain. Thousands under one is a tunnel or an advert network.
- Look for domains that only one computer in the company has ever asked about.

### Normal
A few thousand questions a day from each person's computer, mostly for the same few hundred names. Advert and content networks make long, ugly names too.

### Stop
- Make every computer use your DNS server, and block port 53 to anywhere else.
- Keep the questions and answers for at least three months.
- Let only your own people use your server for looking up names, or it will be used to attack others.

### Find
What this computer remembers | Get-DnsClientCache | Windows | command | Names it looked up lately.
Which server it asks | /etc/resolv.conf | Linux | path | On many systems this points at a helper. Try resolvectl status.
The server on Windows | %SystemRoot%\System32\dns | Windows | path | Holds the zone files and, once you turn it on, the debug log.
The server on Linux | /etc/bind/ or /etc/named.conf | Linux | path | For BIND.

## encrypted-dns
ports: 443, 853
also: DoH, DNS over HTTPS, DoT, DNS over TLS, DoQ, DNS over QUIC
attack: T1071.004, T1573, T1572
events: ref-network-telemetry-zeek
links: service-dns, attack-dns-tunnelling, attack-c2-beaconing, service-https-tls
source: RFC 8484, DNS over HTTPS | https://www.rfc-editor.org/rfc/rfc8484
source: RFC 7858, DNS over TLS | https://www.rfc-editor.org/rfc/rfc7858
source: RFC 9462, finding an encrypted server | https://www.rfc-editor.org/rfc/rfc9462
source: Zeek, the TLS log | https://docs.zeek.org/en/master/scripts/base/protocols/ssl/main.zeek.html

These are the same questions as ordinary DNS, put inside an encrypted connection. Nobody on the way can read or change them.

That is good for people in a cafe. In a company it can hide names from the log you rely on, because browsers and malware can both ask a server of their own choice.

### Steps
who: you = Browser | has its own settings | laptop
who: old = Your DNS server | is not asked | server
who: doh = A public DNS server | on the internet | cloud

you > old: "Where is the encrypted server?"
The browser needs one ordinary question to get started.
log: old | Zeek dns.log | on your network
query = dns.example.net
id.orig_h = 10.0.4.12 ~ 10.0.8.3 ! A database server. It has no browser, and no reason to look this up.

you > doh: Connect
On port 853 it is plain to see. On port 443 it looks like any website.
log: doh | Zeek ssl.log | on your network
server_name = dns.example.net
id.resp_p = 853 ~ 443
next_protocol = h2

you > doh: Every question from now on
Your own server hears nothing more from this browser.
quiet: Only the size and timing of the traffic can be seen. ~ A computer that browses all day and asks your DNS server for nothing is doing its lookups somewhere else.

### Check
- Compare the two logs: computers that make connections but ask no DNS questions.
- Search the TLS log for the names of the well-known public DNS servers.
- On a server, find the program that made the connection. It is never a browser there.

### Normal
Phones and home laptops, whose browsers do this by themselves. Computers that your company manages should follow your setting.

### Stop
- Set the browser's policy yourself, so that it uses your server.
- Block port 853, and the well-known DNS servers on port 443.
- Offer encryption on your own server, and people lose nothing.

### Find
In Edge | edge://policy, "DnsOverHttpsMode" | Any | setting | Chrome has the same name under chrome://policy.
In Firefox | about:policies, "DNSOverHTTPS" | Any | setting | Empty means that nobody has decided.
In Windows | netsh dns show encryption | Windows | command | The servers that Windows knows how to reach this way.

## mdns
ports: 5353
also: Multicast DNS, Bonjour, Avahi, Zeroconf, DNS-SD, AirPlay, .local
attack: T1557.001, T1046
events: ref-network-telemetry-zeek
links: service-llmnr, attack-llmnr-nbt-ns-poisoning, service-dns
source: RFC 6762, Multicast DNS | https://www.rfc-editor.org/rfc/rfc6762
source: RFC 6763, finding services | https://www.rfc-editor.org/rfc/rfc6763
source: Microsoft, moving on from NetBIOS and LLMNR | https://techcommunity.microsoft.com/blog/networkingblog/aligning-on-mdns-ramping-down-netbios-name-resolution-and-llmnr/3290816

mDNS lets devices find each other with no server at all. It is how your phone lists the television and the printer.

Every device announces its name and what it can do, so listening for a minute gives anyone a map of the network. Nothing proves that an announcement is honest.

### Steps
who: you = Your phone | wants to print | phone
who: all = Everybody nearby | the local network | router
who: prn = Printer | listens for its name | gear

you > all: "Any printers here?"
The question goes to a group address, and does not leave the local network.
log: all | Zeek dns.log | on your network
id.resp_h = 224.0.0.251
id.resp_p = 5353
query = _ipp._tcp.local ~ _services._dns-sd._udp.local ! "Tell me every kind of service there is." A person looks for a printer. A scanner asks this.

prn > all: "Me. I am Printer-2"
The answer is shouted as well, so that others need not ask.
log: all | Zeek dns.log | on your network
answers = Printer-2._ipp._tcp.local
id.orig_h = 10.0.4.40 ~ 10.0.4.66 ! Another computer is using the printer's name.

you > prn: Send the page
From here on it is an ordinary connection.
quiet: Look for it under the port it uses, 631 for this printer. ~ The page went to whoever answered, and so did any password you typed.

### Check
- Listen for one minute on each network, and list what announces itself.
- Look for two devices that claim one name.
- Read the names. Devices often give away a person, a model or a version.

### Normal
Steady chatter from phones, televisions, speakers, printers and Macs. Servers have little to say here.

### Stop
- Keep guests, meeting-room screens and desks on separate networks.
- Turn it off on servers, where nothing needs to be discovered.
- Do not use .local for the names of your own Windows domain, as the two get in each other's way.

### Find
See what is announced | avahi-browse -a | Linux | command | On a Mac, use dns-sd -B _services._dns-sd._udp.
Who listens | ss -ulnp 'sport = :5353' | Linux | command | Browsers often do, as well as the system.
The Windows setting | HKLM\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters | Windows | registry | EnableMDNS is 0 when it is off.

## dhcp
ports: 67, 68, 546, 547
also: Dynamic Host Configuration Protocol, lease, DHCPv6, dhcpd, Kea
attack: T1557.003, T1557
events: ref-network-telemetry-zeek
links: attack-dhcp-spoofing, attack-rogue-access-point, fundamentals-wifi-and-vpn-ipv4-ipv6-configuration
source: RFC 2131, DHCP | https://www.rfc-editor.org/rfc/rfc2131
source: RFC 8415, DHCP for IPv6 | https://www.rfc-editor.org/rfc/rfc8415
source: Zeek, the DHCP log | https://docs.zeek.org/en/master/scripts/base/protocols/dhcp/main.zeek.html

DHCP gives each device an address when it joins the network, and tells it which router and DNS server to use.

Its log is what turns "10.0.4.12 did it" into the name of a laptop. Whoever answers first is believed, so a false server can send everybody's traffic through itself.

### Steps
who: you = Your laptop | just plugged in | laptop
who: srv = DHCP server | has addresses to lend | server

you > srv: "Can I have an address?"
The laptop has none yet, so it calls out to the whole network.
log: srv | Zeek dhcp.log | on your network
msg_types = DISCOVER, OFFER, REQUEST, ACK
mac = 52:54:00:3c:9f:12
host_name = LAPTOP-07 ~ kali ! The usual name of an attacker's toolkit. Many forget to change it.

srv > you: "Use 10.0.4.12 until tomorrow"
The loan is called a lease. The offer also names the router and the DNS server.
log: srv | Zeek dhcp.log | on your network
assigned_addr = 10.0.4.12
server_addr = 10.0.4.1 ~ 10.0.4.66 ! Not your DHCP server. Somebody plugged in another one.
lease_time = 86400.0

you > srv: "May I keep it?"
Halfway through the lease it asks again, straight to the server this time.
quiet: A short line in the server's own log, and no more. ~ If the laptop never asks again, somebody may have typed an address in by hand to stay out of this log.

### Check
- Make sure that every answer came from your own servers.
- For any address in an alert, look up who had it at that minute. It may belong to somebody else by now.
- Look for one plug that asks for many addresses with a new hardware address each time.

### Normal
A wave each morning, then renewals through the day. Phones change their hardware address by themselves, so one phone can appear many times.

### Stop
- Turn on DHCP snooping on your switches, so that only the right port can answer.
- Keep the log for as long as you keep your other logs, since they make no sense without it.

### Find
On a Windows server | %SystemRoot%\System32\dhcp | Windows | path | One text file for each day of the week, so it is overwritten after seven days.
On Linux | /var/lib/dhcp/dhcpd.leases or /var/lib/kea/kea-leases4.csv | Linux | path | Who has what at this moment.
On your own computer | ipconfig /all | Windows | command | Shows the server that gave you the address.

## ntp
ports: 123
also: Network Time Protocol, chrony, w32time, NTS, monlist
attack: T1124, T1498.002
events: ref-network-telemetry-zeek
links: service-kerberos, service-syslog
source: RFC 5905, NTP version 4 | https://www.rfc-editor.org/rfc/rfc5905
source: RFC 8915, protected time | https://www.rfc-editor.org/rfc/rfc8915
source: CISA, NTP amplification attacks | https://www.cisa.gov/news-events/alerts/2014/01/13/ntp-amplification-attacks-using-cve-2013-5211
source: Microsoft, the Windows time service | https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings
source: Zeek, the NTP log | https://docs.zeek.org/en/master/scripts/base/protocols/ntp/main.zeek.html

NTP keeps clocks right, to within a few thousandths of a second.

Certificates, sign-in codes and Kerberos tickets all stop working when a clock drifts. So do investigations, because events from two servers cannot be put in order. Old servers can also be tricked into flooding a stranger with replies.

### Steps
who: you = Your server | its clock drifts | server
who: src = Time server | a better clock | tower

you > src: "What time do you make it?"
It notes when it asked, to work out how long the trip took.
log: src | Zeek ntp.log | on your network
id.orig_h = 10.0.8.3
id.resp_h = 10.0.0.5 ~ 198.51.100.9 ! Not one of your time servers. Whoever controls it can move this clock.
mode = 3 ~ 7 ! A private kind of request. One of these, called monlist, was used to flood others.

src > you: "This time, and I am this good"
Stratum says how far it is from a real clock. 1 has one attached, 2 asks a 1, and so on.
log: src | Zeek ntp.log | on your network
mode = 4
stratum = 2 ~ 16 ! "My own clock is not right." Its answer should be ignored.

you > you: Nudge the clock
Small errors are fixed by running slightly fast or slow, so that time never jumps backwards.
quiet: The system log mentions only large changes. ~ On Windows, event 4616 in the Security log says who changed the time and by how much. A person doing this by hand may be hiding when they did something else.

### Check
- Compare the clocks of ten servers with your own. Anything over a second needs a reason.
- List the outside time servers your network talks to. Two or three is plenty.
- Before you build a timeline, write down how far out each clock was.

### Normal
A small question every minute to every quarter of an hour, from everything. In a Windows domain, computers ask their domain controller.

### Stop
- Let a few servers of your own ask the internet, and everything else ask them.
- Block port 123 from outside, unless you run a public time server.
- Use NTS where both ends support it, as plain NTP cannot prove who answered.

### Find
On Windows | w32tm /query /status | Windows | command | Shows where the time came from, and the stratum.
On Linux | chronyc tracking | Linux | command | "System time" is how far out it is. With systemd alone, use timedatectl.

## bgp
ports: 179
also: Border Gateway Protocol, autonomous system, ASN, RPKI, route
attack: T1557, T1583, T1584
events: ref-network-telemetry-zeek
links: attack-bgp-route-hijacking, service-ospf, fundamentals-network-path
source: RFC 4271, BGP-4 | https://www.rfc-editor.org/rfc/rfc4271
source: RFC 6811, checking who may announce a route | https://www.rfc-editor.org/rfc/rfc6811
source: FRRouting, BGP | https://docs.frrouting.org/en/latest/bgp.html
source: MANRS | https://manrs.org/

BGP is how the big networks of the internet tell each other which addresses can be reached through them. It is what holds the internet together.

It was built on trust: a network can claim addresses that are not its own, and its neighbours may believe it. A mistake or a lie can then pull other people's traffic to the wrong place within minutes.

### Steps
who: you = Your border router | network 64500 | router
who: isp = Your provider | network 64501 | router
who: far = The rest of the internet | thousands of networks | globe

you > isp: Open a session
The two routers were each told about the other by hand, down to the network number.
log: isp | Router log, neighbour change | on your border router
state = Up ~ Down ! If nobody was working on it, find out why. Every route learned here has just gone.

you > isp: "192.0.2.0/24 is here"
Your router announces your addresses, and only those.
quiet: Your router keeps a table of what it announced, not a log. ~ If it announces something that is not yours, half the internet may send it to you. This is called a route leak.

isp > far: Pass it on
Each network adds its own number to the front, so the path can be read afterwards.
log: far | A route monitoring service | on the public internet
prefix = 192.0.2.0/24 ~ 192.0.2.0/25 ! Half of your range. The smaller announcement always wins.
path = 64510 64501 64500 ~ 64510 64666 ! The last number is where it starts, and it is not you.

### Check
- Look up your own ranges on a public route viewer. You should be the only starting point.
- Compare what you announce with what you own.
- Look for sessions that came up with a neighbour nobody remembers adding.

### Normal
Sessions stay up for months. The tables behind them never stop changing, with thousands of small updates an hour from around the world.

### Stop
- Sign your ranges with RPKI, so that others can refuse a false claim.
- Turn away announcements that RPKI says are wrong, and set a limit on how many you accept from each neighbour.
- Let only your neighbours' addresses reach port 179.

### Find
Neighbours | show bgp summary | Network | command | The wording is close to this on most makes.
What you send | show bgp ipv4 unicast neighbors 192.0.2.1 advertised-routes | Network | command | In FRRouting and Cisco. Use your neighbour's address.

## ospf
also: Open Shortest Path First, link-state routing, protocol 89
attack: T1557, T1565.002
events: ref-network-telemetry-packet-capture-and-wireshark
links: attack-ospf-route-manipulation, service-bgp
source: RFC 2328, OSPF version 2 | https://www.rfc-editor.org/rfc/rfc2328
source: FRRouting, OSPF | https://docs.frrouting.org/en/latest/ospfd.html

OSPF lets the routers inside one organisation draw a shared map, and work out the shortest way to everywhere. When a cable breaks, they redraw it in seconds.

A false router that is let into the group can put anything it likes on the map, and the others will send traffic its way. OSPF is not TCP or UDP, so it has no port number. A firewall rule needs protocol 89.

### Steps
who: a = Router A | head office | router
who: b = Router B | the warehouse | router

a > b: "Hello, I am here"
Every ten seconds, to a group address, on each link where it is switched on.
quiet: Hello messages are not logged, as there would be too many. ~ If you can see one from an ordinary desk, so can an attacker, and it holds all they need to join in.

b > a: "Then we are neighbours"
They compare settings, and a password if you set one, then swap their maps.
log: a | Router log, neighbour change | on router A
neighbour = 10.0.0.2 ~ 10.0.4.66 ! That address is a desk. A computer has joined your routers.
state = Full

b > a: "I can reach 10.0.8.0/24"
Each router repeats the news to the rest, until all of them have the same map.
quiet: The map changes, and no line is written. ~ A new route appears in every table, with the false router as its source. Compare today's table with last week's.

### Check
- List each router's neighbours, and tick them off against your drawing of the network.
- Plug a laptop into a desk and listen for hello messages. There should be none.
- Look for new routes to servers that matter, above all for single addresses.

### Normal
Quiet for weeks. A flurry when a link fails, or while somebody works on the network.

### Stop
- Make every link passive, except those between two of your own routers.
- Set a password on each of those links, using SHA in place of MD5 or plain text.

### Find
Neighbours | show ip ospf neighbor | Network | command | "Full" means that they share a map.
The map | show ip ospf database | Network | command | Lists each router, and what it says it can reach.
In a capture | ospf | Any | query | A display filter for Wireshark.

## ike-ipsec
ports: 500, 4500
also: IPsec, IKEv2, IKEv1, ESP, NAT-T, site-to-site VPN, strongSwan
attack: T1133, T1572, T1110.002
events: ref-network-telemetry-zeek
links: attack-vpn-account-abuse, service-openvpn, service-wireguard, fundamentals-wifi-and-vpn-vpn-handshake-keys-adapter
source: RFC 7296, IKEv2 | https://www.rfc-editor.org/rfc/rfc7296
source: RFC 3948, IPsec through a home router | https://www.rfc-editor.org/rfc/rfc3948
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

IPsec joins two networks over the internet, so that an office and a data centre behave as if a cable ran between them. IKE is the conversation at the start, where the two ends agree on keys.

The box that does it sits on the edge of your network and faces everybody. A weak shared password, or a hole in its software, opens the inside.

### Steps
who: a = Office firewall | one end | firewall
who: b = Data centre firewall | the other end | firewall

a > b: "Here is what I can do"
They agree on a method and make a shared secret, without sending it.
log: b | Zeek conn.log | on your network
proto = udp
id.orig_h = 203.0.113.10 ~ 198.51.100.61 ! Not one of your offices. Expect plenty of these, as scanners knock on this port all day.
id.resp_p = 500

a > b: "And this proves who I am"
With a certificate, or a password that both ends know. From here on it is encrypted.
quiet: Each firewall keeps its own log, and every maker words it differently. ~ Look for failures that come from many addresses. In the old version 1, one mode sends a hash of the shared password to anybody who asks.

a > b: Traffic, wrapped up
It travels as ESP, which has no ports, or inside UDP 4500 when a router on the way changes addresses.
log: b | Zeek conn.log | on your network
id.resp_p = 4500
duration = 86390.2
orig_bytes = 912004331 ~ 96126805504 ! Ninety-six gigabytes in a day, over a link that usually carries one.

### Check
- List the far ends that may connect. Each should be a place you can name.
- See whether any link still uses IKE version 1, or a shared password that has not changed in years.
- Check the maker's security notices for this box today, and its version.

### Normal
A few long connections between fixed addresses, with new keys every few hours. Remote staff add short ones that come and go.

### Stop
- Use version 2, with certificates.
- Install updates for this box before anything else, since it is the front door.
- Say which networks may use each link, in place of "everything".

### Find
On Linux | ip xfrm state | Linux | command | Shows live keys, so do not paste the output anywhere.
With strongSwan | swanctl --list-sas | Linux | command | Which links are up, and since when.
On Windows | Get-VpnConnection | Windows | command | The connections set up for this person.

## openvpn
ports: 1194
also: .ovpn, tls-crypt, SSL VPN
attack: T1133, T1572, T1078
events: ref-linux-journalctl-and-linux-logging, ref-network-telemetry-zeek
links: attack-vpn-account-abuse, artefact-vpn-profiles-client-certificates-and-recovery-material, service-wireguard, service-ike-ipsec
source: OpenVPN 2.6, its manual | https://openvpn.net/community-docs/community-articles/openvpn-2-6-manual.html
source: OpenVPN, the lines it logs | https://github.com/OpenVPN/openvpn/blob/master/src/openvpn/multi.c
source: MITRE ATT&CK, coming in through remote access | https://attack.mitre.org/techniques/T1133/

OpenVPN carries your traffic to another network inside an encrypted tunnel. It runs on nearly anything, over UDP or TCP.

People get in with one small file that holds a certificate and key. Whoever copies that file can come in as them, unless a password is needed as well.

### Steps
who: you = Your laptop | holds a .ovpn file | laptop
who: srv = VPN server | at the edge | server
who: lan = The network inside | where the servers are | db

you > srv: "Hello, this is my certificate"
It begins like a visit to a secure website, and both sides show a certificate.
log: srv | The VPN server's log | on the server
common name = r.lopez
address = 203.0.113.20:51840 ~ 198.51.100.61:40022 ! A hosting company, not a home or a phone.

srv > you: "You are now 10.8.0.6"
The server lends you an address on the inside, and says which networks to send through the tunnel.
log: srv | The VPN server's log | on the server
message = MULTI_sva: pool returned IPv4=10.8.0.6 ~ MULTI: new connection by client 'r.lopez' will cause previous active sessions by this client to be dropped. ! The same certificate was already in use somewhere else.

you > lan: Work as if you were there
Inside, the borrowed address is all that anybody sees.
log: lan | Zeek conn.log | on your network
id.orig_h = 10.8.0.6
id.resp_p = 443 ~ 445
conn_state = SF ~ REJ ! Refused by one computer after another. This visitor is looking for a way on.

### Check
- Keep the server's log beside your other logs, because it alone links the borrowed address to a person.
- Look for one name connected from two places.
- List the certificates that were never cancelled, and compare them with who still works here.

### Normal
One or two connections a day for each person, from the same few homes. Phones drop and come back often.

### Stop
- Ask for a password and a second factor as well as the certificate.
- Give each person their own certificate, and cancel it on the day they leave.
- Turn on tls-crypt, so that the server does not answer strangers at all.

### Find
Server settings | /etc/openvpn/server/ | Linux | path | Look for "client-to-client" and "duplicate-cn".
Who is on now | The file named after "status" in the settings | Linux | file | Rewritten every minute or so.
Its log | journalctl -u 'openvpn*' | Linux | command | Unless the settings send it to a file.

## wireguard
ports: 51820
also: wg, wg-quick, Tailscale
attack: T1572, T1133, T1573.002
events: ref-linux-journalctl-and-linux-logging, ref-network-telemetry-zeek
links: service-openvpn, artefact-vpn-profiles-client-certificates-and-recovery-material, attack-vpn-account-abuse
source: WireGuard, how it works | https://www.wireguard.com/protocol/
source: Linux manual, wg | https://man7.org/linux/man-pages/man8/wg.8.html
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

WireGuard is a small, fast VPN. Each side has a key pair, and knows the public keys of those it will talk to. There are no user names or passwords.

It says nothing to strangers, so a scan cannot find it. It is just as easy for an intruder to install, and gives them a quiet private road into your network.

### Steps
who: a = Laptop | has a private key | laptop
who: b = Server | knows its public key | server

a > b: "It is me", sealed
One packet, which only the server can open. A stranger gets no reply at all.
log: b | Zeek conn.log | on your network
proto = udp
id.orig_h = 203.0.113.20 ~ 10.0.8.3 ! One of your own servers, calling out. Did anybody here set that up?
id.resp_p = 51820

b > a: "And it is me"
One packet back, and the tunnel is ready.
quiet: WireGuard writes no log unless the kernel's debug messages are turned on. ~ Do not wait for a failed sign-in. A wrong key is dropped in silence.

a > b: Your traffic
They make fresh keys every couple of minutes. If the laptop moves from Wi-Fi to phone, the tunnel moves with it.
log: b | Zeek conn.log | on your network
duration = 5402.7 ~ 604790.1 ! A week without a break, which suits two offices and not a person.
orig_bytes = 48211930

### Check
- Run "wg show" on servers that should have no VPN, and look for network adapters that nobody asked for.
- Match every public key in the settings with a person or a place.
- Look for long UDP conversations with one outside address, on any port, as the port is easy to change.

### Normal
A tunnel that is not in use sends almost nothing. One in use looks like a steady stream to one address.

### Stop
- Remove a person's key when they leave. Nothing runs out by itself.
- Give each key the smallest AllowedIPs that works.
- Decide which outside addresses your servers may reach, so that a private tunnel cannot start.

### Find
What is running | sudo wg show | Linux | command | Peers, the last handshake, and how much was sent.
The settings | /etc/wireguard/ | Linux | path | Holds the private key. Only root should be able to read it.
On Windows | C:\Program Files\WireGuard\Data\Configurations\ | Windows | path | Encrypted for this computer.

## http-proxy
ports: 3128, 8080
also: Squid, forward proxy, web gateway, CONNECT, SOCKS, WPAD
attack: T1090, T1071.001, T1567
events: ref-network-telemetry-proxy-and-secure-web-gateway-logs
links: attack-c2-beaconing, attack-data-exfiltration, service-http, service-https-tls
source: Squid, access rules | https://wiki.squid-cache.org/SquidFaq/SquidAcl
source: Squid, the format of its log | https://www.squid-cache.org/Doc/config/logformat/
source: RFC 9110, HTTP | https://www.rfc-editor.org/rfc/rfc9110
source: MITRE ATT&CK, using a proxy | https://attack.mitre.org/techniques/T1090/

A proxy fetches web pages on other people's behalf. Companies send everybody through one, to see and control what goes in and out.

Its log is one of the best you can have, as it ties a person to a website and a time. A proxy that serves strangers is a different matter: others will use it to hide, and the blame lands on you.

### Steps
who: you = Your browser | told to use a proxy | laptop
who: px = Proxy | asks and records | shield
who: web = Website | sees only the proxy | globe

you > px: "Open a road to www.example.com"
For a secure site, the browser asks for a tunnel with the word CONNECT.
log: px | Squid access log | on the proxy
client address = 10.0.4.12
method = CONNECT
URL = www.example.com:443 ~ 203.0.113.80:4444 ! A bare address, and a port that no website uses.
user name = r.lopez ~ - ! Nobody signed in. A program is doing this, not a person.

px > web: Connect
The proxy goes out in its own name.
quiet: The website's log shows the proxy's address, whoever is behind it. ~ If the website is a hacker's, this is where your record matters, because theirs says nothing about you.

web > px: The page
The proxy passes it back, and notes how much came and how long it took.
log: px | Squid access log | on the proxy
result = TCP_TUNNEL/200 ~ TCP_DENIED/403 ! Refused. One is a rule at work. The same one every sixty seconds is malware calling home.
bytes = 48213

### Check
- Look for connections at even intervals, day and night.
- Sort by data sent out, not only by data fetched.
- Try to use the proxy from outside. It should refuse you.

### Normal
Thousands of lines an hour, busiest at mid-morning. Update services and advert networks fill much of it.

### Stop
- Let only your own networks use it, and refuse everybody else.
- Allow CONNECT to port 443 only.
- Block direct web access, so that nothing can go round it.

### Find
Its settings | /etc/squid/squid.conf | Linux | path | Read the http_access lines in order. The first match wins.
Its log | /var/log/squid/access.log | Linux | path | Times are in seconds since 1970.
On a Windows computer | netsh winhttp show proxy | Windows | command | For services. A person's own setting is under Internet Options.
