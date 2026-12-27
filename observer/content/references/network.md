# Network

reviewed: 2026-12-27

## network-telemetry-packet-capture-and-wireshark
also: pcap, pcapng, packet capture, display filter, sniffing, SNI
tools: *Wireshark, tshark, tcpdump
attack: T1040
links: ref-network-telemetry-zeek, service-https-tls, service-dns, attack-on-path-attack, attack-c2-beaconing, attack-dns-tunnelling
source: Wireshark, the tshark command | https://www.wireshark.org/docs/man-pages/tshark.html
source: Wireshark, how display filters work | https://www.wireshark.org/docs/man-pages/wireshark-filter.html
source: Wireshark, every DNS field | https://www.wireshark.org/docs/dfref/d/dns.html
source: Wireshark, every TLS field | https://www.wireshark.org/docs/dfref/t/tls.html

A packet capture is a full copy of what went over the network, one packet at a time. Wireshark opens it and explains each part. tshark does the same without a window.

Logs say what a program chose to write down. A capture shows what was really sent, so it can settle an argument. It is also large, private, and only as good as the place it was taken.

### Inside
title: The start of one web visit, as Wireshark lists it.
columns: yes
No.  Time    Source        Destination   Protocol  Info
{1:1    0.0000}  10.0.4.23     10.0.4.2      DNS       {2:Standard query A files.example}
2    0.0211  10.0.4.2      10.0.4.23     DNS       Standard query response A {3:203.0.113.52}
3    0.0223  10.0.4.23     203.0.113.52  TCP       50122 to 443 {4:[SYN]}
4    0.0408  203.0.113.52  10.0.4.23     TCP       443 to 50122 {4:[SYN, ACK]}
5    0.0410  10.0.4.23     203.0.113.52  TCP       50122 to 443 {4:[ACK]}
6    0.0415  10.0.4.23     203.0.113.52  TLS       {5:Client Hello (SNI=files.example)}
7    0.0702  203.0.113.52  10.0.4.23     TLS       {6:Application Data}

1. Order and time
Each packet has a number, and the seconds since the capture began.

2. A name is looked up
Ordinary DNS is not hidden, so you can read the name.

3. The answer
Now you know which address belongs to that name. Look for it in the packets below.

4. Three steps to connect
SYN, SYN ACK, ACK. If you see only the first, nobody answered.

5. The last thing you can read
As the hidden part begins, the computer still says which site it wants. Some browsers now hide this too.

6. Hidden from here on
You can see when it was sent and how much, but not what it says.

### Which
Filters worth knowing
ip.addr == 203.0.113.52 | Everything to or from one address.
dns.flags.response == 0 | DNS questions, without the answers.
tls.handshake.type == 1 | The start of each hidden connection, with the site's name.
http.request | Web requests that anybody can read.
tcp.flags.syn == 1 && tcp.flags.ack == 0 | Every attempt to connect. Many at once is a scan.

### Check
- Begin with the list of conversations: who spoke to whom, how much, and for how long.
- Look up the names. A long row of strange ones may be data leaving through DNS.
- Look for a steady beat, such as a small packet to one address every sixty seconds.

### Commands
```bash Who spoke to whom, and how much
tshark -r capture.pcapng -q -z conv,ip
```
```bash Every site name that was asked for
tshark -r capture.pcapng -Y "tls.handshake.type == 1" -T fields \
  -e frame.time -e ip.src -e tls.handshake.extensions_server_name
```
```bash DNS questions, counted
tshark -r capture.pcapng -Y "dns.flags.response == 0" -T fields -e dns.qry.name | sort | uniq -c | sort -rn | head
```

### Mistakes
- Capturing in the wrong place. A computer on a switch sees its own traffic, and hardly any of its neighbours'.
- Mixing up the two kinds of filter. "port 443" chooses what to record, and "tcp.port == 443" chooses what to show.
- Sharing a capture without thinking. It can hold passwords and private messages.

### Stop
- Ask first. Recording other people's traffic needs permission, at work as well.
- Give captures a size limit and an end date, and keep them where few people can open them.

## network-telemetry-proxy-and-secure-web-gateway-logs
also: Squid access.log, secure web gateway, SWG, web filter log, CONNECT, TCP_TUNNEL, TCP_DENIED
tools: Squid
links: service-http-proxy, service-https-tls, ref-network-telemetry-zeek, attack-c2-beaconing, attack-data-exfiltration, attack-phishing
source: Squid, its log formats | https://wiki.squid-cache.org/Features/LogFormat
source: Squid, what the codes mean | https://wiki.squid-cache.org/SquidFaq/SquidLogs

A web proxy fetches pages for everybody else. Each computer asks it, and it asks the website, so its log says who went where. A secure web gateway is the same thing, run as a paid service with a list of bad sites.

It is often the one log that ties a person's name to a web address. That is where you find who clicked a link, and who else has been to the same place since.

### Inside
title: Two lines from Squid's access.log. Other proxies keep the same facts under other names.
{1:1795144447.220} {2:184} {3:10.0.4.23} {4:TCP_TUNNEL/200} {5:6120} {6:CONNECT files.example:443} {7:jo} HIER_DIRECT/203.0.113.52 -
{1:1795144451.018} {2:2} {3:10.0.4.23} {4:TCP_DENIED/403} {5:3902} {6:GET http://203.0.113.52/update} {7:jo} HIER_NONE/- text/html

1. When
Seconds since 1970, in world time.

2. How long it took
In thousandths of a second. A tunnel is only written down when it closes, so a long one turns up late.

3. Who asked
The computer's address. Check who had it at that moment.

4. What happened
TUNNEL means that a hidden connection was passed through. DENIED means that the proxy refused.

5. How much came back
In bytes, towards the computer. What the computer sent out is not in this number.

6. What was asked for
CONNECT shows the site's name and nothing after it. With plain HTTP you see the whole address, as in the second line.

7. Which person
Only there when people have to sign in to the proxy.

### Check
- Find everybody who went to the same address, and not only the person who reported it.
- Look for addresses that are bare numbers, for names first seen today, and for visits at a steady beat.
- Look for computers that never appear. They may be going round the proxy.

### Commands
```bash Who went to one site
grep "files.example" /var/log/squid/access.log | awk '{print $3, $8}' | sort | uniq -c | sort -rn
```
```bash What was refused, by computer
awk '$4 ~ /DENIED/ {print $3, $7}' /var/log/squid/access.log | sort | uniq -c | sort -rn | head
```
```bash Turn the time into something you can read
date -u -d @1795144447
```

### Normal
Most lines come from programs and not from people: updates, mail, chat and open browser tabs, all calling the same few sites every minute.

### Stop
- Let computers reach the web only through the proxy, and refuse the rest at the firewall.
- Make people sign in to it, so that the log holds a name and not only an address.

## network-telemetry-zeek
also: conn.log, Zeek logs, Bro, conn_state, network flow, zeek-cut
tools: Zeek
links: ref-network-telemetry-packet-capture-and-wireshark, service-dns, service-https-tls, service-smb, attack-c2-beaconing, attack-data-exfiltration, attack-port-scanning-and-service-discovery
source: Zeek, the connection log | https://docs.zeek.org/en/current/reference/logs/conn.html
source: Zeek, every field of the connection log | https://docs.zeek.org/en/current/scripts/base/protocols/conn/main.zeek.html
source: Zeek, the list of its logs | https://docs.zeek.org/en/current/reference/zeekscript/log-files.html

Zeek listens to a copy of the network's traffic and writes down what it heard: one line for each connection, each DNS question, each web request and each file. It used to be called Bro.

It is much smaller than a full recording, so you can keep months of it. And it sits outside the computers it watches, so an attacker on one of them cannot change what it wrote.

### Record
log: conn.log | on the Zeek sensor
uid = CHhAvVGS1DHFjwGM9 | This connection's own number. The same number is in every other log about it.
id.orig_h = 10.0.4.23 | The computer that started it.
id.resp_h = 198.51.100.80 ~ 203.0.113.52 | The computer that answered. ! No other computer here talks to it.
id.resp_p = 443 | The port that was called.
service = ssl ~ (nothing) | What Zeek recognised by listening, whatever the port. ! Port 443 should be speaking TLS, and this is something else.
duration = 4.2 ~ 28800.6 | How long it lasted, in seconds. ! Eight hours. Web visits last seconds.
orig_bytes = 1840 ~ 912340221 | How much the first computer sent. ! About 900 MB went out.
resp_bytes = 51277 ~ 20480 | How much came back. ! Far less than was sent. A web visit is the other way round.
conn_state = SF ~ S1 | How it ended. SF is a normal start and finish. S0 means that nobody answered. ! It had started, and had not finished when the line was written.
history = ShADadFf ~ ShADad | What happened, one letter for each kind of packet. Capitals are from the computer that started it. ! There is no F, so neither side said goodbye.
then: A line is only written when Zeek stops following the connection, so a very long one turns up hours late.

### Which
Its other logs
dns.log | Every name that was asked for, and the answer.
ssl.log | Every hidden connection, with the site's name when it was given.
http.log | Web requests that were not hidden.
files.log | Files that it saw go past, with their hashes when that is turned on.
kerberos.log, ntlm.log | Windows sign-ins that crossed the network.
smb_files.log, smb_mapping.log | Shared files and folders that were opened.
notice.log | Things that Zeek itself found worth telling you.

### Check
- Sort by time and by bytes sent. The longest and the largest connections are the first to explain.
- Take the uid to the other logs to see the name, the certificate or the file.
- Count S0 for each computer. One with hundreds is knocking on doors.

### Commands
```bash The longest connections
zeek-cut duration id.orig_h id.resp_h id.resp_p service orig_bytes < conn.log | sort -rn | head
```
```bash Computers that got no answer the most
zeek-cut id.orig_h conn_state < conn.log | awk '$2 == "S0" {print $1}' | sort | uniq -c | sort -rn | head
```
```bash Everything about one connection, when the logs are JSON
jq -c 'select(.uid == "CHhAvVGS1DHFjwGM9")' *.log
```

### Mistakes
- Thinking that it sees everything. It only hears the part of the network it was connected to.
- Forgetting address sharing. Behind a router, many computers can appear as one.
- Reading a missing log as good news. If Zeek cannot make sense of the traffic, it writes a connection and nothing more.
