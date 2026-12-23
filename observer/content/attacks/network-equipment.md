# Routers, phones and the machines behind them

reviewed: 2026-12-23

## bgp-route-hijacking
links: service-bgp, port-179, attack-on-path-attack, attack-ospf-route-manipulation
source: RIPE NCC, how YouTube was taken offline in 2008 | https://www.ripe.net/publications/news/youtube-hijacking-a-ripe-ncc-ris-case-study/
source: Cloudflare, what RPKI does | https://blog.cloudflare.com/rpki/
source: RFC 7454, running BGP safely | https://www.rfc-editor.org/rfc/rfc7454.html
source: RFC 6811, checking who may announce an address | https://www.rfc-editor.org/rfc/rfc6811.html
source: MANRS, the guide for networks | https://manrs.org/netops/guide/

The internet is thousands of networks telling each other "send traffic for these addresses to me". One of them says it about addresses that belong to somebody else, and is believed.

Traffic for your website goes to another company, or to nowhere. Nothing on your own network has changed, and it may only be happening to visitors from some countries.

### Steps
who: bad = Another network | AS64500 | building
who: isp = Big provider | passes routes on | tower
who: web = Your website | 192.0.2.0/23 | globe
who: you = Visitor | far away | user

bad > isp: "192.0.2.0/24 is here"
It announces half of your block. Routers always prefer the more exact address, so this beats your own announcement.
log: isp | A route monitoring service | on the public internet
then: It warns you that your addresses have a new origin, AS64500, or a smaller block than you announce. That is often the first you hear of it.

isp > you: Pass the news along
Within minutes, routers around the world believe it. In 2008, a block meant for Pakistan alone sent YouTube's traffic there from all over the world.
quiet: Your own routers see nothing odd, as they still know where you are.

you > bad: Visit your website
The page does not load, or a copy of it does.
quiet: Your web server's log simply has fewer visitors than usual.

web > isp: Announce something smaller
You announce two halves of the hijacked block, and traffic comes back. YouTube did the same.
quiet: You also phone the provider that passed it on, and ask them to filter it.

### Check
- Ask several "looking glass" sites in different countries which network your addresses come from.
- Look at the time it began, and at whether the origin is a neighbour, a typing mistake, or a stranger.
- Check whether anybody obtained a certificate for your site during that time, in the public certificate logs.

### Normal
Companies that protect websites from floods announce their customers' addresses for them, by agreement. You should know in advance who may do that for you.

### Stop
- Sign your addresses with RPKI, which lets others refuse a false origin.
- Ask your provider whether they check it, and refuse invalid routes on your own routers.
- Use a monitoring service, and keep your provider's night-time number where you can find it.

### Find
Who announces an address? | show bgp ipv4 unicast 192.0.2.0/24 | Network | command | On your own router. The last number in the path is the origin.
The world's view | RIPEstat, BGPlay | Any | store | Replays what happened, minute by minute.
Is it signed? | An RPKI validator, with your address and AS number | Any | command | The answer is valid, invalid or not found.

## ospf-route-manipulation
attack: T1565.002
tools: Loki, FRRouting
events: ref-network-telemetry-packet-capture-and-wireshark
links: service-ospf, attack-on-path-attack, attack-bgp-route-hijacking, artefact-network-device-configuration-backups
source: RFC 6863, how safe OSPF is | https://www.rfc-editor.org/rfc/rfc6863.html
source: FRRouting, OSPF settings | https://docs.frrouting.org/en/latest/ospfd.html
source: Juniper, OSPF authentication | https://www.juniper.net/documentation/us/en/software/junos/ospf/topics/topic-map/configuring-ospf-authentication.html
source: MITRE ATT&CK, Transmitted Data Manipulation | https://attack.mitre.org/techniques/T1565/002/

Routers inside a company tell each other the way with OSPF. If they accept anyone who speaks it, an attacker's laptop can join in as one more router, and give false directions.

One laptop on one socket can draw traffic from the whole company towards itself, or break the network in every building at once.

### Steps
who: me = Attacker | on an office socket | laptop
who: r1 = Office router | speaks OSPF to this socket | router
who: r2 = Other routers | believe what they hear | router

r1 > me: "Hello, any routers here?"
It says so every ten seconds. On a socket for people there should be no routers to answer, and no need to ask.
quiet: This message is itself the mistake. Look for it in a capture taken at any desk.

me > r1: "Yes, me"
Free router software on a laptop is enough. With no password set, they become neighbours.
log: r1 | Router log, neighbour change | on the office router
then: It names a neighbour you do not know and says it has reached the state "Full". Turn on "log-adjacency-changes" to get this.

me > r2: "The payroll servers are this way"
The false route spreads by itself to every router in the area.
quiet: No router objects. The new route appears in all of their tables, with the attacker as its source.

### Check
- List each router's neighbours and compare them with your plan.
- Ask who the false route came from. Every entry carries the number of the router that made it.
- Switch off the socket first, and then watch the routes go back.

### Normal
Neighbours come and go when a link fails or a router restarts. The names stay the same.

### Stop
- Set the ports that face people to "passive", so that OSPF is not spoken there.
- Require a password on every link between routers, using HMAC-SHA rather than MD5.
- Save the settings and the list of neighbours each night, and compare.

### Find
Neighbours | show ip ospf neighbor | Network | command | On Cisco and FRRouting. Look for one you cannot name.
Who said that? | show ip ospf database external | Network | command | "Advertising Router" is the source.
OSPF where it should not be | ospf | Network | command | A display filter for Wireshark. Try it from an office socket.

## snmp-abuse
attack: T1602.001
tools: snmpwalk, onesixtyone
events: ref-network-telemetry-zeek
links: service-snmp, port-161, artefact-network-device-configuration-backups, attack-port-scanning-and-service-discovery
source: MITRE ATT&CK, SNMP (MIB Dump) | https://attack.mitre.org/techniques/T1602/001/
source: RFC 3414, security in SNMPv3 | https://www.rfc-editor.org/rfc/rfc3414.html
source: Zeek, the SNMP log | https://docs.zeek.org/en/master/scripts/base/protocols/snmp/main.zeek.html
source: NCSC, managing network devices | https://www.ncsc.gov.uk/guidance/acquiring-managing-and-disposing-network-devices

SNMP is how monitoring tools ask a router or printer how it is doing. In the old versions the password is one word, sent in the clear, and often still "public".

The answers give the attacker a map of your network: names, addresses, neighbours and software versions. If a second word, "private", also works, they can change settings too.

### Steps
who: me = Attacker | inside the network | laptop
who: sw = Switch | answers questions | switch
who: tf = Attacker's file server | on the same laptop | bucket

me > sw: Try "public"
The word is called a community string. A tool can test a long list of them in seconds.
log: sw | Zeek snmp.log | on your network
id.orig_h = 10.0.4.23 ! Your monitoring server is 10.0.8.30. This is somebody's desk.
version = 2c ! The old kind, with no encryption.
community = public ! The password, in plain sight.

me > sw: Ask for everything
One command walks through thousands of answers.
log: sw | Zeek snmp.log | on your network
get_bulk_requests = 412 ! Monitoring asks for the same few things. This asks for all of them.
get_responses = 412
display_string = Core switch, Building 2, 3rd floor ! They now know what it is, and where.

me > sw: Change something
On some equipment, one written value makes it copy its whole configuration, passwords and all, to a file server.
log: sw | Zeek snmp.log | on your network
community = private
set_requests = 6 ! Someone is writing. Most companies never use this at all.

sw > tf: Here is my configuration
The file goes out by TFTP, which has no password.
log: tf | Zeek conn.log | on your network
id.orig_h = 10.0.0.12
id.resp_h = 10.0.4.23 ! A switch is sending a file to a desk.
id.resp_p = 69

### Check
- List every address that has asked an SNMP question today. There should be one or two.
- Search for any value above 0 in set_requests, and compare that device's settings with the backup.
- Change the community strings and the device's passwords, as both have been seen.

### Normal
A monitoring server asks each device the same questions every few minutes, for ever. Printers are often asked by office computers as well.

### Stop
- Use SNMPv3 with a password and encryption ("authPriv"), and turn off versions 1 and 2c.
- Allow questions from the monitoring server only, on each device.
- Turn off writing. You will not miss it.

### Find
Questions being asked | snmp.log, grouped by id.orig_h and community | Network | log | Shows both the visitors and the words that work.
Does "public" work? | snmpwalk -v2c -c public 10.0.0.12 system | Network | command | Try it on your own devices, before somebody else does.

## ipmi-and-bmc-abuse
attack: T1078.001
tools: ipmitool
events: ref-network-telemetry-zeek
links: service-ipmi-rmcp, port-623, attack-evil-maid, attack-bootkit
source: Rapid7, a guide to IPMI | https://www.rapid7.com/blog/post/2013/07/02/a-penetration-testers-guide-to-ipmi/
source: ipmitool, its manual | https://manpages.debian.org/bookworm/ipmitool/ipmitool.1.en.html
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

Most servers have a second, tiny computer inside. It lets administrators switch the server on, see its screen and load a disk from far away, even when the server is off. Its names include iLO, iDRAC and BMC.

Whoever controls it might as well be standing in front of the server with a screwdriver. The server's own antivirus cannot see it, and reinstalling the server does not clean it.

### Steps
who: me = Attacker | inside the network | laptop
who: bmc = Small computer inside | 10.0.99.12 | sensor
who: srv = The server | sees nothing | server

me > bmc: Ask for a password's fingerprint
This is a flaw in the design of IPMI 2.0. It hands over a scrambled copy of any user's password before you have signed in.
log: bmc | Zeek conn.log | on your network
id.orig_h = 10.0.4.23 ! From a desk. Only your administrators' network should ever come here.
id.resp_h = 10.0.99.12
id.resp_p = 623
proto = udp

me > me: Guess it at home
A default password, such as root and calvin on older Dell servers, falls at once.
quiet: The guessing is done on the attacker's own computer.

me > bmc: Sign in and add a user
A second account is there for later, in case the first is changed.
log: bmc | The device's own event log | on the small computer
then: Most makers note sign-ins and new users in the web page of the device. It is seldom sent anywhere, so go and look.

me > srv: Restart it from my disk
The attacker attaches a disk image over the network and starts the server from that. Now the server's own disk can be read or changed.
quiet: The server's log just stops. A restart that nobody planned is the only sign.

### Check
- List the users on the device, and compare them with a similar server.
- Look for restarts nobody can explain, and for attached disk images.
- After a break-in, reset the device to its factory settings and update it, as well as cleaning the server.

### Normal
Monitoring tools read temperatures and fan speeds from these all day. They come from one address, and never add users.

### Stop
- Put these devices on a network of their own, which only administrators can reach.
- Change the maker's default password on the day the server arrives. Use a long one, different for each server.
- Turn off IPMI over the network where the web page is enough, and keep the firmware up to date.

### Find
Users on the device | ipmitool user list 1 | Linux | command | Run it on the server itself.
The device's event log | ipmitool sel list | Linux | command | Covers power, opened cases and restarts. Sign-ins are often in the web page only.
Who is visiting | conn.log, where id.resp_p is 623 | Network | log | Add ports 443 and 5900 for the web page and the screen.

## sip-registration-abuse-and-toll-fraud
attack: T1496
tools: SIPVicious
events: ref-network-telemetry-zeek
links: service-sip, port-5060, attack-rtp-media-interception-and-injection, attack-brute-force-and-password-guessing
source: Twilio, what toll fraud is | https://www.twilio.com/docs/glossary/what-is-toll-fraud
source: Asterisk, the wrong password event | https://docs.asterisk.org/Asterisk_22_Documentation/API_Documentation/AMI_Events/InvalidPassword/
source: Asterisk, call records | https://docs.asterisk.org/Configuration/Reporting/Call-Detail-Records-CDR/CDR-Specification/
source: Zeek, the SIP log | https://docs.zeek.org/en/master/scripts/base/protocols/sip/main.zeek.html

An office phone system runs over the network, and each phone signs in with a number and a password. The attacker guesses one, and makes calls that you pay for.

The calls go to expensive numbers abroad, and the attacker gets a share of the price. It is done at night or over a weekend, and the bill can be huge by Monday.

### Steps
who: me = Attacker | with a scanning tool | laptop
who: pbx = Your phone system | reachable from the internet | server
who: tel = Costly number abroad | the attacker gets a share | phone

me > pbx: Which numbers exist?
The tool tries every extension from 100 to 999.
log: pbx | Zeek sip.log | on your network
id.orig_h = 203.0.113.9
method = REGISTER ! "I am a phone. Please sign me in."
user_agent = friendly-scanner ! The name that the tool SIPVicious gives by default.
status_code = 404

me > pbx: Guess extension 201's password
Many are the same as the extension, or 1234.
log: pbx | Asterisk security log, InvalidPassword | on the phone system
AccountID = 201
RemoteAddress = IPV4/UDP/203.0.113.9/5078 ! From the internet. Your phones are all inside.
then: Hundreds of these, and then a SuccessfulAuth from the same address.

pbx > tel: Call, and keep calling
Dozens of calls are made at once, and kept open as long as possible.
log: pbx | Asterisk call record | on the phone system
src = 201
dst = 00882135550177 ! A satellite or premium number, to a place you never call.
start = 2026-12-19 02:14:09 ! In the small hours of a Saturday.
billsec = 3541 ! Nearly an hour.
disposition = ANSWERED

### Check
- Stop calls abroad first, by phoning your provider if need be. Then investigate.
- List the calls made outside working hours, by extension and country.
- Change the password of every extension, not only the one that was used.

### Normal
A few people call abroad for work. Their calls are short, one at a time, and made in the daytime.

### Stop
- Keep the phone system off the internet, and let phones outside the office connect through the VPN.
- Give each phone a long random password that nobody has to type.
- Bar the countries you never call, and set a daily spending limit with your provider.

### Find
Call records | /var/log/asterisk/cdr-csv/Master.csv | Linux | path | One line for each call. Other systems call it "call detail records".
Failed sign-ins | /var/log/asterisk/security | Linux | path | Must be turned on in logger.conf.
Phones signed in now | asterisk -rx "pjsip show contacts" | Linux | command | An address outside your network needs explaining.

## rtp-media-interception-and-injection
attack: T1040, T1123
tools: Wireshark
events: ref-network-telemetry-packet-capture-and-wireshark
links: service-rtp-rtcp, service-sip, attack-arp-spoofing, attack-sip-registration-abuse-and-toll-fraud
source: RFC 3550, how calls are carried | https://www.rfc-editor.org/rfc/rfc3550.html
source: RFC 3711, encrypted calls (SRTP) | https://www.rfc-editor.org/rfc/rfc3711.html
source: MITRE ATT&CK, Network Sniffing | https://attack.mitre.org/techniques/T1040/

The sound of an internet phone call travels in small packets called RTP. Without encryption, anyone who can see the packets can listen to the call, or slip in sound of their own.

People read out card numbers and passwords on the phone. Listening needs only a free tool, and leaves no trace on the phones.

### Steps
who: a = Caller | reads out a card number | phone
who: b = Call centre | writes it down | phone
who: me = Attacker | on the same network | laptop

me > a: Get in between
On a modern network, a computer sees only its own traffic. First they must trick the others into sending theirs.
quiet: This step is where they can be caught. Look for ARP spoofing.

a > b: Talk
Fifty small packets a second go each way, on ports that change with every call.
log: b | Zeek sip.log | on your network
method = INVITE ! The start of a call. The sound itself follows separately.
request_from = <sip:201@pbx.corp.example>
request_to = <sip:300@pbx.corp.example>
content_type = application/sdp

me > me: Save the sound
Wireshark finds the calls in a capture and plays them, with a button for it.
quiet: Listening is silent. If the calls are encrypted, all they have is noise.

me > b: Say something else
Packets are numbered, but not signed. False ones with the right number are played as if they were real.
quiet: Both sides hear an odd click, or words nobody said. Phones keep counts of lost and late packets, which may jump.

### Check
- Capture one of your own calls, and try to play it. If you can, so can they.
- Look for a third address sending to the port used by the call.
- Write down which calls took place in that time, and what was said on them.

### Normal
Call centres record calls on purpose, using a copy of the traffic made by the switch. That goes to one known server.

### Stop
- Turn on SRTP, which encrypts and signs the sound, and SIP over TLS, which protects the key it uses.
- Keep phones in a VLAN of their own.
- Protect that network against ARP and DHCP tricks, as listening begins there.

### Find
Calls in a capture | Telephony, then VoIP Calls, in Wireshark | Network | command | "RTP/SAVP" in the call set-up means it is encrypted, and "RTP/AVP" means that it is not.
Ports used for sound | /etc/asterisk/rtp.conf | Linux | path | The usual range is 10000 to 20000.
