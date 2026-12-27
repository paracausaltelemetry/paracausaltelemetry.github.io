# From URL to Pixels

reviewed: 2026-12-27

## browser-request
also: browser, URL, web request, web page, page load, OSI, TCP/IP, DNS, TCP, QUIC, TLS, HTTP, rendering
links: service-dns, service-https-tls, service-http, service-http-proxy, attack-on-path-attack
source: MDN, how browsers work | https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work
source: Chromium, the life of a navigation | https://chromium.googlesource.com/chromium/src/+/refs/heads/main/docs/navigation.md
source: Chromium, its error messages | https://chromium.googlesource.com/chromium/src/+/main/net/base/net_error_list.h
source: Chrome, the Network panel | https://developer.chrome.com/docs/devtools/network/reference

You type an address, press Enter, and a page appears. This is everything that happens in between, one step at a time, with a page of its own for each step.

When a website will not load, one of these steps is the one that failed. If you know the order, you can find which one, and who can mend it. The same order tells you which logs to open when you are looking into something.

### Steps
who: app = Browser | what you see | app
who: pc = Your computer | sends and receives | laptop
who: way = The way there | routers and cables | router
who: web = Website | often many machines | server

app > app: You press Enter
The browser works out whether you typed a search or an address, then takes the address apart.
page: url-navigation

app > app: "Do I have it already?"
It may hold a copy of the page, a cookie that says who you are, or a rule about how to visit this site.
page: browser-state-policy

app > way: "Where is it?"
Computers find each other by number. DNS turns the name into one.
page: browser-dns

pc > way: Out of the door
The number is far away, so your computer hands the packet to your router.
page: local-network

way > web: Across the internet
Firewalls, a company proxy and many routers pass it along. Each one only knows the next stop.
page: network-path

pc > web: "Can you hear me?"
Both ends agree to talk. They count everything they send, and send again whatever goes missing.
page: tcp-quic

app > web: "Prove who you are"
The website shows a certificate, and the two agree on a secret. From here on, nobody in between can read along.
page: tls

app > web: "The page, please"
One short question goes out, with a few notes about you and your browser.
page: http

web > web: The website gets to work
A saved copy may answer at once. If not, the question goes on to a server, its code and its database.
page: edge-origin

web > app: "Here it comes"
The browser reads the first lines, decides whether to show the page, and gives it a process of its own.
page: navigation-commit

app > app: Drawing the page
Text and tags become boxes, the boxes get a size and a place, and then they get their colours.
page: rendering-pipeline

app > app: And if it went wrong?
Each step leaves a trace somewhere. The first missing one shows where the trip ended.
page: browser-evidence

### Check
- Press F12 in your browser, open Network, and load a page. Every line is one trip like this one.
- Click the first line, then Timing. Several of these steps are there, each with the time it took.
- Load the same page again. Far fewer steps are needed the second time.

### Wrong
- ERR_NAME_NOT_RESOLVED | The name could not be turned into a number. Start at step 3.
- ERR_CONNECTION_TIMED_OUT | The number was found, and nobody answered. Look at steps 5 and 6.
- ERR_CERT_DATE_INVALID, or any other CERT message | The website could not prove who it is. That is step 7.
- 502, 503 or 504 | You did reach the website. Something behind its front door is broken, which is step 9.

## url-navigation
also: scheme, host, port, path, query, fragment, beforeunload, HSTS, URL components, IDNA, punycode, xn--, percent encoding, default port, look-alike domain, address bar, omnibox
links: attack-phishing, attack-drive-by-download, service-http, service-https-tls
source: WHATWG, how a URL is read | https://url.spec.whatwg.org/
source: RFC 3986, the parts of an address | https://www.rfc-editor.org/rfc/rfc3986.html
source: Chromium, the life of a navigation | https://chromium.googlesource.com/chromium/src/+/refs/heads/main/docs/navigation.md
source: Chromium, names in other alphabets | https://chromium.googlesource.com/chromium/src/+/main/docs/idn.md
source: Google, HTTPS by default | https://security.googleblog.com/2025/10/https-by-default.html
source: MDN, asking before you leave | https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event

The browser first decides what you typed. Words go to your search engine, and an address is taken apart and used.

Everything after this depends on how the address is read, and people read addresses badly. A fake sign-in page counts on you looking at the start of the name. The browser looks at the end.

### Inside
title: An ordinary address, and one that is made to fool you
{1:https}://{2:www.example.com}{3::443}{4:/shoes/red}{5:?size=9}{6:#reviews}
https://{7:www.example.com}.{8:login-check.example}/shoes

1. How to talk
With https the visit is encrypted. With http, anybody on the way can read it and change it.

2. Who to talk to
Read it from the right. The site is example.com, and www is a name that its owner added.

3. Which door
A computer has thousands of numbered doors, called ports. 443 is the usual one for https, so the browser leaves it out.

4. What you want
This often looks like a folder on a disk. It does not have to be one: the website may read it as it likes.

5. Extra details
Everything after the question mark is a note for the website. It ends up in the website's logs, so a password never belongs here.

6. A place on the page
The browser keeps this part to itself. It is never sent.

7. The bait
This is only a label in front of somebody else's name. Whoever owns a name can put any words they like before it.

8. The real owner
The last part decides. This page belongs to login-check.example, whatever comes first.

### Steps
who: you = You | type and press Enter | user
who: bar = Address bar | reads what you typed | app
who: old = The old page | still on the screen | log
who: net = The network | nothing sent yet | globe

you > bar: "example.com/shoes"
The browser guesses whether this is a search or an address. The list under the bar shows which one it has chosen, before you press Enter.
see: Type one word, then add .com to it. Watch the first line of the list change.

bar > bar: Fill in the gaps
It adds https:// and makes the name lower case. Letters from other alphabets are rewritten as a name that starts with xn--, because DNS only takes plain ones.
see: Copy the address of this page and paste it somewhere. The https:// is there, even if you never typed it.

bar > old: "May I leave?"
A page with unsaved work can ask you to confirm. It only gets to ask if you have clicked or typed something on it.
see: Start filling in a long form, then close the tab. Some sites ask first.

bar > net: Go
The old page stays on the screen until an answer comes back. That is why a slow site seems to do nothing at first.
quiet: For an https address, the network can learn the name of the site, but not the rest of the address.

### Check
- Read the name in an address from the right, up to the second dot. With endings such as co.uk, go one word further. That is who you are dealing with.
- Point at a link without clicking. The address it leads to appears in the corner of the window.
- Be careful with a name that starts with xn--. It is written in another alphabet, and some of those letters look just like ours.

### Wrong
- A search opens instead of the site | The browser took your words for a search. Put https:// in front.
- The address changes after you press Enter | The site sent you on, or the browser switched to https. Both are ordinary. Judge the address where you end up.
- Chrome asks before it opens a site | The site has no https. Since version 154, Chrome checks with you before it opens a public site without it.

### Find
Pages visited, in Chrome | %LOCALAPPDATA%\Google\Chrome\User Data\Default\History | Windows | path | A small SQLite database. Edge has the same file, under Microsoft\Edge.
Pages visited, on a Mac | ~/Library/Application Support/Google/Chrome/Default/History | macOS | path | Copy it before you open it, as Chrome keeps it locked.
Rules set by a company | HKLM\SOFTWARE\Policies\Google\Chrome | Windows | registry | For Edge, look under Microsoft\Edge.

## browser-state-policy
also: cache, cookies, service worker, HSTS, PAC, proxy, extensions, policy, browser cache key, HTTP freshness, ETag, 304 revalidation, back-forward cache, bfcache, hard refresh, private window, incognito
links: artefact-browser-cookies-and-session-stores, artefact-browser-password-databases, attack-browser-credential-and-session-theft, service-http-proxy
source: WHATWG, how a browser fetches | https://fetch.spec.whatwg.org/
source: MDN, saved copies | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching
source: MDN, cookies | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies
source: RFC 6797, HTTPS only | https://www.rfc-editor.org/rfc/rfc6797.html
source: Microsoft, proxies in Edge | https://learn.microsoft.com/en-us/deployedge/configure-microsoft-edge-proxy-support
source: web.dev, the back button's copy | https://web.dev/articles/bfcache

Before it uses the network, the browser looks at what it already has: rules about the site, saved copies of its files, and cookies.

This is why a second visit is quicker, and why a mended site can still look broken to you alone. Thieves want it too. A copied cookie can let them in as you, with no password.

### Steps
who: tab = The tab | wants a page | app
who: rule = Rules | what has to happen | shield
who: kept = Saved things | from earlier visits | db
who: net = The network | the slow way | globe

tab > rule: "Must this be HTTPS?"
A site can say that it is only ever to be visited with encryption (HSTS). After that, the browser changes http to https by itself, before anything is sent.
see: Open chrome://net-internals/#hsts and look up a site that you use.

tab > kept: "Can its helper answer?"
Some sites leave a small program in your browser, called a service worker. It hears every request first, and can answer without the network.
see: F12, then Application, then Service workers.

tab > kept: "Is there a fresh copy?"
A file comes with a note of how long it may be used again. If that time is not up, the trip ends here.
see: F12, then Network. In the Size column, a saved copy says so instead of giving a size.

kept > net: "Has this one changed?"
The copy is too old to use without asking. The browser sends the file's label (its ETag), and a short 304 means: no change, use yours.
see: F12, then Network. Reload the page and look for 304 in the Status column.

kept > net: Take the cookies along
The cookies for this site go with the request. They are how it knows that you signed in yesterday.
see: Click a request in Network, and find Cookie among its headers.

rule > net: "Which way out?"
A company can name a proxy in a policy, or hand out a short script (a PAC file) that picks one for each address.
see: Open chrome://policy or edge://policy. An empty list means that nobody has decided for you.

### Check
- In F12, open Network, tick Disable cache and reload. This is what a new visitor gets.
- Open the same page in a private window. Your cookies do not come along, so the site does not know you.
- In F12, open Application, then Cookies. A cookie without a tick under HttpOnly can be read by any script on the page.

### Wrong
- Everybody says it is mended, and you still see the fault | You have an old copy. Reload with the cache off.
- It works in a private window only | A bad cookie, an old copy or an extension is in the way. Clear what is saved for that one site.
- You cannot click past a warning about the certificate | The site asked for HTTPS only, so the browser is not allowed to offer a way round.
- The Back button shows old figures | The whole page was kept in memory as you left it. Reload it.

### Find
Cookies in Chrome | %LOCALAPPDATA%\Google\Chrome\User Data\Default\Network\Cookies | Windows | path | The values are encrypted, and tied to this computer.
Saved files in Chrome | %LOCALAPPDATA%\Google\Chrome\User Data\Default\Cache | Windows | path | Old files make way for new ones.
Everything, on Linux | ~/.config/google-chrome/Default | Linux | path | Chromium uses ~/.config/chromium.

## browser-dns
also: DNS, AAAA, CNAME, HTTPS record, SVCB, DNSSEC, DoH, DoT, resolver, hosts file, dig, nslookup, DNS header flags, DNS message format, negative caching, DNS TCP fallback, DNSSEC validation, HTTPS records, Happy Eyeballs, TTL
links: service-dns, service-encrypted-dns, attack-dns-cache-poisoning, attack-dns-tunnelling
events: sysmon-22
source: RFC 1034, how names work | https://www.rfc-editor.org/rfc/rfc1034.html
source: RFC 1035, a message and its flags | https://www.rfc-editor.org/rfc/rfc1035.html
source: RFC 2308, remembering a no | https://www.rfc-editor.org/rfc/rfc2308.html
source: RFC 4035, signed answers | https://www.rfc-editor.org/rfc/rfc4035.html
source: RFC 8305, two kinds of address | https://www.rfc-editor.org/rfc/rfc8305.html
source: RFC 9460, the HTTPS record | https://www.rfc-editor.org/rfc/rfc9460.html
source: Zeek, the DNS log | https://docs.zeek.org/en/master/scripts/base/protocols/dns/main.zeek.html

Names are for people. Before it can connect, the browser needs the number that belongs to the name, and it asks several helpers in turn.

Everybody who passes an answer on also keeps it for a while. That makes the web quick. It also means that an old or wrong answer can live on in places that you cannot see.

### Steps
who: app = Browser | needs a number | app
who: pc = Your computer | keeps a short list | laptop
who: res = DNS server | does the asking | server
who: own = The name's owners | know the answer | globe

app > pc: "Do you know this name?"
The browser looks in its own memory first. Then the computer checks its hosts file and the names it looked up lately.
see: On Windows, ipconfig /displaydns prints what your computer remembers.

pc > res: "Can you find it?"
One question asks for an old-style address (A) and one for a new-style address (AAAA). Browsers can also ask for an HTTPS record, with tips on how to connect.
log: res | Zeek dns.log | on your network
query = www.example.com
qtype_name = AAAA
rcode_name = NOERROR ~ NXDOMAIN ! There is no such name. Check the spelling, then ask whether it is a name that only exists inside your company.

res > own: "Who looks after it?"
It works down from the top. The root knows who runs .com, .com knows who runs example.com, and they know the rest.
see: On Linux or a Mac, dig +trace www.example.com shows the whole walk.

own > res: "Here. Keep it 300 seconds"
The answer carries a time limit (TTL). Until it runs out, your DNS server can answer anybody else who asks.
quiet: The owners see your DNS server, and not you.

res > app: "Here you are"
With both kinds of address in hand, the browser tries the new kind first. If nothing comes back within about a quarter of a second, it starts on the old kind as well.
see: F12, Network, click a request, then Timing. DNS Lookup is missing when the answer was remembered.

### Inside
title: An answer, as the dig command prints it
status: {1:NOERROR}, id: {2:41322}
flags: {3:qr} {4:rd} {5:ra} {6:ad}
www.example.com.  {7:300}  IN  {8:A}  {9:192.0.2.44}

1. How it went
NOERROR is a proper answer. NXDOMAIN means that the name does not exist. SERVFAIL means that the server tried and got nowhere.

2. A number to match
The question had this random number, so the answer must have it too. It makes a forged answer harder to slip in.

3. qr: this is an answer
Questions and answers have the same shape. This flag tells them apart.

4. rd: please do the walk for me
Recursion desired. Your computer asks for the final answer, not for directions.

5. ra: I do that here
Recursion available. The owners' own servers usually leave this out, as they only answer for their own names.

6. ad: the signatures are right
The server checked them (DNSSEC). Two more flags to know: aa comes from the name's own server, and tc means cut short, so ask again over TCP.

7. Time left
The seconds until this must be thrown away. Ask again and watch it count down.

8. The kind of record
A is an address and AAAA is a newer, longer one. CNAME says that this is another name for something else.

9. The number
This is what the browser wanted all along.

### Check
- Look up one name with nslookup, first normally and then with the address of another DNS server after it. Compare the two.
- Run dig twice in a row, and see how many seconds have gone from the time limit.
- Open your hosts file. On most computers there is nothing in it but comments.

### Wrong
- It works on your phone and not on your computer | They ask different DNS servers. A VPN often changes which one your computer uses.
- A brand new name "does not exist" | Somebody asked before it was ready, and the no was remembered too. Wait, or run ipconfig /flushdns.
- The site moved, and you still reach the old one | An old answer is still being kept somewhere on the way. The time limit says how long.
- A company name works everywhere except in the browser | The browser may be asking an encrypted DNS server of its own choice.

### Find
Fixed names on Windows | %SystemRoot%\System32\drivers\etc\hosts | Windows | path | Beats DNS. Malware has been known to add lines here.
Fixed names elsewhere | /etc/hosts | Linux and macOS | path | The same idea, and the same format.
What Chrome remembers | chrome://net-internals/#dns | Any | setting | Has a button to empty it.

## local-network
also: route table, default gateway, ARP, NDP, MAC address, Ethernet, frame, packet, MTU, MTU MSS, encapsulation, Ethernet header, IPv4 header, IPv6 header, longest prefix match, path MTU discovery, 169.254
links: attack-arp-spoofing, attack-evil-twin, attack-rogue-access-point, service-dhcp
events: ref-network-telemetry-packet-capture-and-wireshark
source: RFC 1812, the most exact route wins | https://www.rfc-editor.org/rfc/rfc1812.html
source: RFC 826, ARP | https://www.rfc-editor.org/rfc/rfc826.html
source: RFC 4861, the IPv6 way | https://www.rfc-editor.org/rfc/rfc4861.html
source: RFC 1191, finding the largest size | https://www.rfc-editor.org/rfc/rfc1191.html
source: RFC 2923, when packets vanish | https://www.rfc-editor.org/rfc/rfc2923.html
source: RFC 9293, TCP | https://www.rfc-editor.org/rfc/rfc9293.html
source: RFC 3927, addresses that start with 169.254 | https://www.rfc-editor.org/rfc/rfc3927.html

The website is far away, so your computer only has to get the packet as far as your router. That is one short hop, over a cable or Wi-Fi.

This hop runs on trust. Any computer on the same network can claim to be the router, and yours will believe it. That is why the network in a cafe deserves more care than the one at home.

### Steps
who: pc = Your computer | has a packet to send | laptop
who: lan = Everybody nearby | on the same network | switch
who: gw = Router | the way out | router

pc > pc: Near or far?
The computer compares the number with its list of routes, and the most exact match wins. If nothing else fits, the packet goes to the router.
see: Run route print on Windows, or ip route on Linux. The line with 0.0.0.0 or default is the way out.

pc > lan: "Who has 10.0.4.1?"
It knows the router's IP address, but a network card is reached by a different number, its MAC address. So it asks everybody (ARP). IPv6 has its own way of asking, called neighbour discovery.
quiet: Few networks keep a record of this, so a false answer can go unseen.

gw > pc: "I do, at 02:00:5e:10:00:01"
Your computer writes this down for a short while. It has no means of checking that it is true.
see: Run arp -a. Your router's address should be in the list.

pc > gw: The packet, in an envelope
The packet is addressed to the website, and its envelope (the frame) to the router. The router opens the envelope, puts the packet in a new one, and sends it on.
see: In Wireshark, click any packet. The first line is the envelope, and each line after it is one layer further in.

gw > pc: "That will not fit"
Every link has a largest size (its MTU), and 1,500 bytes is the usual one. When a packet is too big for the next link, the router says so, and your computer sends smaller ones.
quiet: Some firewalls throw this message away. Then small things work, large ones hang, and nothing says why.

### Inside
title: One packet, from the outside in
{1:Frame to 02:00:5e:10:00:01}
  {2:IPv4 to 192.0.2.44}
  {3:Time to live 64}
  {4:Do not fragment}
    {5:TCP to port 443}
    {6:Largest piece 1460}
      {7:The data}

1. The envelope
This is your router's MAC address, and your own is on it too. Both are gone after the first hop, and new ones take their place.

2. The real address
The website's own number, which stays the same all the way. Your number is there as well, for the answer.

3. How many hops are left
Each router takes one off. At zero the packet is thrown away, so a lost one cannot go round for ever.

4. Never cut this up
A router that finds it too big has to say so. IPv6 routers never cut packets up, so there it needs no flag.

5. Which program
The port on the far side leads to the web server. Your side has one too, picked at random, so that the answer finds the right program.

6. How much fits
1,500 bytes, less 20 for the IP part and 20 for the TCP part. That leaves 1,460 for data (the MSS).

7. What you wanted to say
In the very first packet this is empty. Later on it is encrypted, and all the parts above it are still in plain sight.

### Check
- Find your router with ipconfig, next to Default Gateway, then find the same address in arp -a.
- On Windows, ping your router with ping -f -l 1472, and then with 1473. The second is one byte too big for a link of 1,500, as 28 bytes go on headers.
- Run arp -a on a network that you do not know. Two addresses with one and the same MAC address deserve a second look.

### Wrong
- Small pages load, and large ones hang | The packets are too big for some link, often a VPN, and the message about it never reaches you.
- Your address starts with 169.254 | Nobody gave you one, so your computer made it up. It only works on the local network. Look at DHCP.
- You can reach the printer, but no website | The way out is missing or wrong. Check the default gateway.

### Find
Routes on Windows | Get-NetRoute | Windows | command | Find-NetRoute with an address tells you which one would be used.
Neighbours on Windows | Get-NetNeighbor | Windows | command | The same list as arp -a, with IPv6 as well.
Neighbours on Linux | ip neigh | Linux | command | FAILED means that nobody answered.

## network-path
also: proxy, PAC, CONNECT, VPN, SASE, SWG, firewall, NAT, CGNAT, BGP, CDN, anycast, traceroute, tracert, NAT state, HTTP CONNECT, PAC proxy, VPN encapsulation, BGP route selection
links: service-http-proxy, service-bgp, service-wireguard, attack-bgp-route-hijacking, attack-vpn-account-abuse
events: ref-network-telemetry-proxy-and-secure-web-gateway-logs
source: RFC 9110, a tunnel through a proxy | https://www.rfc-editor.org/rfc/rfc9110.html
source: Squid, its log | https://wiki.squid-cache.org/SquidFaq/SquidLogs
source: RFC 3022, one address for many | https://www.rfc-editor.org/rfc/rfc3022.html
source: RFC 6598, an address shared by a whole provider | https://www.rfc-editor.org/rfc/rfc6598.html
source: RFC 4271, BGP | https://www.rfc-editor.org/rfc/rfc4271.html
source: RFC 4786, one address in many places | https://www.rfc-editor.org/rfc/rfc4786.html
source: Microsoft, the Windows firewall's log | https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/configure-logging

From your router, the packet goes through whatever your company has put in the way, and then from one network to the next until it reaches the website.

At home there is little in the way. At work, any of these stops can refuse you, slow you down or change the address that you seem to come from. Each one also keeps a record that the others do not have.

### Steps
who: pc = Your laptop | 10.0.4.12 | laptop
who: edge = Your company | proxy and firewall | firewall
who: net = The internet | many networks | globe
who: near = The website | its nearest machines | cloud

pc > edge: "Please connect me"
In many companies, a browser may not go out by itself. It asks the proxy to connect it, and the encrypted visit runs through that tunnel.
log: edge | Squid access log | on the proxy
client address = 10.0.4.12
URL = www.example.com:443
result = TCP_TUNNEL/200 ~ TCP_DENIED/403 ! The proxy said no. The website never heard from you, so there is no point in looking further along.

edge > net: One address for everybody
Private addresses do not work on the internet. The firewall puts its own in place of yours, and remembers which port is whose (NAT).
quiet: The website sees a single address for the whole building. Only the firewall can say who was behind it, and only if it keeps the times and the ports.

net > net: "Which way from here?"
Networks tell their neighbours which addresses they can reach (BGP). Each router picks the next stop, and none of them knows the whole route.
see: Run tracert www.example.com, or traceroute on Linux and a Mac. Each line is a router, and some do not answer.

net > near: To the nearest
A big website can use one address in many cities at once (anycast). The network takes you to the one that is nearest by its own reckoning.
see: Run the same trace from two countries. The two can end at different machines, with one and the same address.

near > pc: The way back
The answer finds its own route, and it is often a different one. The firewall recognises it as the reply to something you sent, and lets it in.
quiet: This is why nobody can start a visit to your laptop from outside, unless a rule was made for it.

### Check
- Compare the address in ipconfig with the one that a "what is my IP" website shows. The difference is NAT.
- Switch your VPN on and run a trace again. The first stops are different.
- Ask what your company's proxy does with encrypted pages. If it opens them, the certificate in your browser is signed by your company.

### Wrong
- It works at home and not at work | The proxy, its certificate or a firewall rule. Ask for the line in the proxy's log at that minute.
- It is slow from one country only | The route, and not the website. Compare a trace from there with one from somewhere else.
- A website blocks you, and you did nothing | You share your address with other people, and one of them misbehaved. Some providers put many homes behind one.

### Find
A person's proxy on Windows | HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings | Windows | registry | ProxyServer is a fixed one. AutoConfigURL is the address of a script.
The Windows firewall's log | %windir%\system32\logfiles\firewall\pfirewall.log | Windows | path | Nothing is written until you turn logging on.
Proxy for Linux programs | env, then https_proxy and no_proxy | Linux | command | Browsers may have a setting of their own.

## tcp-quic
also: SYN, ACK, RST, FIN, sequence number, UDP, stream, congestion, flow control, slow start, retransmission, head-of-line blocking, TCP state machine, TIME_WAIT, CLOSE_WAIT, TCP SYN ACK, TCP sequence number, receive window, congestion window, QUIC packet spaces, QUIC loss recovery, HTTP/3
links: port-443, service-https-tls, attack-port-scanning-and-service-discovery, attack-on-path-attack
events: sysmon-3, ref-network-telemetry-zeek
source: RFC 9293, TCP | https://www.rfc-editor.org/rfc/rfc9293.html
source: RFC 5681, how fast to send | https://www.rfc-editor.org/rfc/rfc5681.html
source: RFC 6928, the first ten packets | https://www.rfc-editor.org/rfc/rfc6928.html
source: RFC 9000, QUIC | https://www.rfc-editor.org/rfc/rfc9000.html
source: RFC 9114, HTTP/3 | https://www.rfc-editor.org/rfc/rfc9114.html
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

The internet may lose packets, or deliver them in the wrong order. TCP and QUIC sort that out, so that the browser gets every byte once and in the right place.

This is where you learn whether anybody is there at all. No answer, a refusal and a broken line all get called "the site is down", and each one points at a different culprit.

### Steps
who: you = Browser | port 51514 | laptop
who: srv = Website | port 443 | server

you > srv: SYN: "Can you hear me?"
It carries a random number, and every byte after it is counted from there.
log: srv | Zeek conn.log | on your network
id.resp_h = 192.0.2.44
id.resp_p = 443
conn_state = SF ~ S0 ! Asked, and nobody answered. Either a firewall threw the packet away, or there is no such computer.
history = ShADadFf ~ S ! One letter for each kind of packet seen. This is a single SYN, and then silence.

srv > you: SYN, ACK: "Yes. And you me?"
The website sends a number of its own, and repeats yours to show that it listened. If nothing uses that port, the answer is RST, which means: go away.
quiet: A refusal comes back at once, and silence takes many seconds. You can tell the two apart by the wait.

you > srv: ACK: "Yes"
The greeting is done, at the cost of one trip there and back. Both sides call the connection established.
see: F12, Network, click a request, then Timing. This is most of Initial connection.

srv > you: Ten packets, then more
The website does not know how much the road can take. It starts with about ten packets, sends more each time they all arrive, and slows down when some go missing.
see: Download a large file. The speed climbs at the start.

you > srv: "Something is missing"
The numbers show a gap, so that piece is sent again. Everything behind it has to wait, even when it belongs to another file.
see: In Wireshark, use the filter tcp.analysis.retransmission.

you > srv: Next time, by QUIC
The website may mention that it also speaks HTTP/3. Then the browser can use QUIC, which greets and encrypts in one trip and runs over UDP. A lost piece only holds up the file that it belongs to.
see: In Network, right-click a column heading and switch on Protocol. h3 is QUIC, and h2 is TCP.

### Inside
title: The states of a connection, as the ss command lists them
{1:LISTEN}       0.0.0.0:443
{2:SYN-SENT}     192.0.2.44:443
{3:ESTAB}        192.0.2.44:443
{4:FIN-WAIT-2}   192.0.2.44:443
{5:CLOSE-WAIT}   192.0.2.44:443
{6:TIME-WAIT}    192.0.2.44:443

1. Waiting for visitors
A program on this computer has opened the port. On a server, you should be able to name every one of these.

2. No answer yet
We knocked and are waiting. Many of these at once means that something is blocked, or that somebody is scanning.

3. Talking
Both sides have agreed, and data can go either way.

4. We have finished
Our side has said goodbye, and the other side knows. It may still have something to send.

5. They have finished
The other side has said goodbye, and the program here has not closed its end. A growing pile of these is a fault in that program.

6. Just in case
All done. The computer keeps the place for a little while, so that a late packet does not end up in a new conversation.

### Check
- List your open connections with netstat -ano on Windows, or ss -tanp on Linux. Match a few of them to programs.
- Turn on the Protocol column in F12, and see which of your sites use h3.
- Test one port with Test-NetConnection www.example.com -Port 443 in PowerShell.

### Wrong
- It hangs, and then times out | The first packet or its answer was thrown away without a word. That is usually a firewall.
- "Connection refused", at once | The computer is there, and nothing is listening on that port.
- "Connection reset" halfway through | Somebody sent RST. A program crashed, or a filter in between cut the line.
- The first page is slow on one network only | UDP may be blocked there. The browser tries QUIC, gives up, and goes back to TCP.

### Find
Connections on Windows | Get-NetTCPConnection | Windows | command | OwningProcess is the number of the program.
Connections on Linux | ss -tanp | Linux | command | The p adds the program, if you are root.
What Chrome did | chrome://net-export | Any | setting | Records every connection to a file, QUIC included.

## tls
also: TLS 1.3, ClientHello, ServerHello, certificate, SNI, ECH, ALPN, trust store, resumption, 0-RTT, TLS 1.3 key schedule, certificate chain validation, CertificateVerify, TLS Finished, SNI ECH, 0-RTT replay, certificate transparency, SCT, padlock
links: service-https-tls, attack-on-path-attack, artefact-code-signing-certificates-and-private-keys, attack-phishing
events: ref-network-telemetry-zeek
source: RFC 9846, TLS 1.3 | https://www.rfc-editor.org/rfc/rfc9846.html
source: RFC 7301, agreeing on HTTP/2 | https://www.rfc-editor.org/rfc/rfc7301.html
source: RFC 9849, hiding the name | https://www.rfc-editor.org/rfc/rfc9849.html
source: RFC 9525, which name counts | https://www.rfc-editor.org/rfc/rfc9525.html
source: CA/Browser Forum, how long a certificate lasts | https://cabforum.org/working-groups/server/baseline-requirements/requirements/
source: Chrome, public records of certificates | https://googlechrome.github.io/CertificateTransparency/ct_policy.html
source: Zeek, the TLS log | https://docs.zeek.org/en/master/scripts/base/protocols/ssl/main.zeek.html
source: Chrome, the security panel | https://developer.chrome.com/docs/devtools/security

TLS does two jobs at once. It checks that the website is the one named in the address, and it gives both sides a secret key, so that nobody on the way can read or change what they say.

It answers one question only: is this really that name? It does not say that the people behind the name are honest. A fake shop can have a perfect certificate for its own address.

### Steps
who: ca = Trusted signers | a list on your computer | shield
who: app = Browser | wants to be sure | app
who: web = Website | has a certificate | server

app > web: Hello, and half of a key
The browser says which site it wants (SNI) and what it can speak (ALPN). It also sends its half of a key exchange, which is safe for anybody to see.
log: web | Zeek ssl.log | on your network
id.orig_h = 10.0.4.12
server_name = www.example.com

web > app: Hello, and the other half
Each side mixes its own half with the other's, and both get the same secret without ever sending it. Every key they need is made from that one, and all that follows is encrypted.
log: web | Zeek ssl.log | on your network
version = TLSv13
next_protocol = h2
established = T ~ F ! The greeting broke off here. The message in the browser says why.

web > app: "This is me", and the proof
Anybody can copy a certificate, as it is public. So the website also signs this very conversation, which takes the private key that belongs to it.
quiet: In TLS 1.3 the certificate is encrypted, so a sensor on the network no longer sees it.

app > ca: "Do we trust who signed this?"
The browser checks the name and the dates, then follows the signatures up to a signer on its own list. Chrome also wants proof that the certificate was entered in a public record.
see: Click the icon to the left of the address, then the line about a secure connection. The certificate is in there.

app > web: Agreed, and the first request
One trip, and the page can already be asked for. On a later visit the request can go out with the first hello (0-RTT). That is quicker, but somebody could record it and send it again.
see: F12, Network, click a request, then Timing. SSL is the time that this took.

### Inside
title: What a certificate says
{1:Subject: www.example.com}
{2:Names: www.example.com, example.com}
{3:Valid: 1 December 2026 to 1 March 2027}
{4:Signed by: Example Signing CA 7}
{5:Public key: EC, 256 bit}
{6:Public record: 2 entries}

1. The old place for the name
Modern programs do not go by this line, and newer certificates may leave it empty.

2. The names that count
The name in the address has to be on this list. A name such as *.example.com covers one level only.

3. From and until
New certificates may last 200 days at most since March 2026. That goes down to 100 days in 2027, and to 47 in 2029, so renewing by hand is on its way out.

4. Who vouches for it
This signer was itself signed by another, and so on up to one that your computer already knows. That is the chain.

5. The half that anybody may see
The other half never leaves the website. Whoever steals it can pretend to be this site.

6. Seen in public
Certificates are entered in public logs. You can search those for your own name, and spot one that you never asked for.

### Check
- Open the certificate of a site that you use, and read the names on it. Sometimes there are dozens.
- In F12, open the "Privacy and security" panel, under More tools, and click a site in the list. It names the version of TLS.
- At work, look at who signed a big public site. If it is your own company, a proxy is reading along.

### Wrong
- ERR_CERT_DATE_INVALID | It has run out, or the clock on your own computer is wrong.
- ERR_CERT_COMMON_NAME_INVALID | The certificate is real, and it belongs to another name.
- ERR_CERT_AUTHORITY_INVALID | Nobody on your list signed it. For your own printer that is ordinary. For a bank, stop.
- It works in the browser and not in a script | The website leaves out part of the chain. Browsers can often fill that in, and scripts cannot.

### Find
Trusted signers on Windows | Cert:\LocalMachine\Root | Windows | path | Look for names that your company did not add.
Trusted signers on Linux | /etc/ssl/certs | Linux | path | Firefox brings a list of its own.
Trusted signers on a Mac | The Keychain Access app | macOS | setting | See System Roots, and what was added under System.

## http
also: GET, POST, Host, authority, headers, cookies, status code, redirect, cache, compression, multiplexing, HTTP/1.1, HTTP/2, HTTP/3, HTTP/2 frames, HTTP/2 frame header, HPACK, HTTP/3 streams, QPACK, HTTP caching semantics, 301, 302, 304, 403, 404
links: service-http, service-https-tls, attack-http-request-smuggling, attack-session-hijacking, attack-cross-site-request-forgery
events: ref-network-telemetry-proxy-and-secure-web-gateway-logs
source: RFC 9110, what HTTP means | https://www.rfc-editor.org/rfc/rfc9110.html
source: RFC 9111, keeping copies | https://www.rfc-editor.org/rfc/rfc9111.html
source: RFC 9113, HTTP/2 | https://www.rfc-editor.org/rfc/rfc9113.html
source: RFC 9114, HTTP/3 | https://www.rfc-editor.org/rfc/rfc9114.html
source: MDN, setting a cookie | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
source: Chrome, the Network panel | https://developer.chrome.com/docs/devtools/network/reference

At last the browser asks for the page. A request is a few lines of text: what I want, from whom, and some notes. The answer has the same shape, with the page underneath.

One page can mean a hundred of these, for its pictures, styles and scripts. If you can read one, you can read a web server's log, find a fault, and see what an attacker was trying.

### Inside
title: One request, and the answer to it
{1:GET} {2:/shoes?size=9}
{3:Host: www.example.com}
{4:Cookie: session=8f2c41}
{5:Accept-Encoding: gzip, br}

{6:200 OK}
{7:Content-Type: text/html}
{8:Cache-Control: max-age=60}
{9:Set-Cookie: basket=3; Secure; HttpOnly; SameSite=Lax}

1. The verb
GET asks for something, and is not meant to change anything. POST hands something over, such as a form.

2. What
The path and the extra details from the address. The part after a # is not here, as the browser kept it.

3. From whom
One machine can hold many websites, so the browser names the one it wants. HTTP/2 and HTTP/3 call this line :authority.

4. "You know me"
HTTP forgets you after every answer. The cookie reminds it, so whoever has the cookie is you.

5. How to squeeze it
The ways of packing that the browser can undo. Text gets a good deal smaller.

6. How it went
The first digit says most of it. 2 is fine, 3 means go elsewhere, 4 means that the request was wrong, and 5 that the website broke.

7. What this is
The browser goes by this line, and not by the ending of the name.

8. How long to keep it
Sixty seconds in this case. With no-store, nobody may keep a copy at all.

9. "Remember this for me"
Secure means over HTTPS only. HttpOnly hides it from scripts. SameSite says whether other websites can cause it to be sent.

### Steps
who: you = Browser | HTTP/2 | app
who: srv = Website | one connection | server

you > srv: Stream 1: the page
HTTP/2 cuts everything into small frames, and each one starts with the number of its stream. Headers that were sent before shrink to a short code.
see: F12, Network, click the first line, then Headers.

you > srv: Stream 3: the style sheet
This does not wait for the page to finish. With the older HTTP/1.1, each connection carries one at a time, so browsers open up to six.
see: In Network, the bars under Waterfall start together.

srv > you: Stream 3 is ready first
The answers may come back in any order, cut up and mixed. The numbers put them back together.
quiet: From outside, all this is one encrypted connection. A web server's log has a line for each request.

srv > you: Stream 1, a piece at a time
The browser starts to read the page before all of it is there. HTTP/3 works the same way, over QUIC.
see: Click the page in Network, then Timing. Content Download is this part.

### Check
- In F12, open Network and click a request. Read the Headers tab from top to bottom once.
- Right-click a request and choose Copy as cURL, then run it. Take care: your cookies are in there.
- Sort the list by Status, and look at everything that is not 200.

### Wrong
- "Too many redirects" | Two rules send you back and forth. Often one insists on https, and the other sends you back to http.
- 401 or 403 | 401 means that you have to sign in. 403 means that you may not have this, even when you are signed in.
- 404 for a page that exists | A letter in the wrong case, a missing slash, or a different website on the same machine.
- 304, and nothing seems to be sent | That is good news. Your saved copy is still right.

### Find
Your own requests | F12, then Network | Any | setting | Tick Preserve log, or the list is wiped at every new page.
What a server was asked | /var/log/nginx/access.log | Linux | path | One line for each request, whatever the version of HTTP.
The same on Windows | %SystemDrive%\inetpub\logs\LogFiles | Windows | path | For IIS. The times are in UTC.

## edge-origin
also: CDN, WAF, reverse proxy, load balancer, origin, web server, application, cache, database, CDN cache key, WAF reverse proxy, forwarded headers, X-Forwarded-For, web root, health check, 502, 503, 504, bad gateway, edge to origin
links: service-http, attack-web-shell, attack-sql-injection, attack-os-command-injection, attack-http-request-smuggling
source: RFC 9111, shared copies | https://www.rfc-editor.org/rfc/rfc9111.html
source: Cloudflare, what its cache says | https://developers.cloudflare.com/cache/concepts/cache-responses/
source: Cloudflare, what is kept | https://developers.cloudflare.com/cache/concepts/default-cache-behavior/
source: MDN, X-Forwarded-For | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For
source: AWS, the load balancer's log | https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-access-logs.html
source: nginx, where files live | https://nginx.org/en/docs/beginners_guide.html

What looks like one website is usually a row of machines. The first one tries to answer by itself, and passes on only what it has to.

Each machine sees only the one before it. If you do not know the row, you will blame the wrong one for a fault, and take the front machine's address for the visitor's.

### Steps
who: edge = Edge | the nearest machines (CDN) | cloud
who: lb = Load balancer | shares out the work | switch
who: app = Web server | runs the site's code | server
who: db = Database | keeps the facts | db

edge > edge: "Have I got this one?"
Pictures and style sheets are usually kept here, and the page itself often is not. If there is a copy, the trip ends now, and the rest of the row never hears of you.
see: In F12, look for a header such as cf-cache-status. HIT means that a copy was used, and MISS that the website was asked.

edge > edge: "Is this an attack?"
A filter (WAF) compares the request with known tricks. It can refuse it, or first ask for proof that you are a person.
quiet: A refusal at this point is missing from the website's own log. It is in the filter's.

edge > lb: Pass it on, with a note
The edge makes a connection of its own, so the next machine sees the edge and not you. Your address goes along in a header, X-Forwarded-For.
log: lb | AWS load balancer access log | in the cloud account
client:port = 198.51.100.20:40211 ! This is the edge, not the visitor.
trace_id = Root=1-6950a1c3-2f8e4b7d1a6c05e93d71b842

lb > app: "This one is yours"
It picks a server that passed its last health check. A server that fails is left out until it is better.
log: lb | AWS load balancer access log | in the cloud account
target:port = 10.0.20.15:8080
target_processing_time = 0.212 ~ -1 ! There was no proper answer to time.
elb_status_code = 200 ~ 502 ! The visitor got an error page.
target_status_code = 200 ~ - ! The server never gave a status, so the error page came from the load balancer.

app > db: "Red shoes, in size 9?"
The code asks the database, often many times for a single page. If the network is fine and the page is slow, look here first.
quiet: Most databases can write down their slow questions, once you turn that on.

app > edge: The finished page
It goes back down the row. On its way out, the edge may keep a copy for the next visitor.
quiet: If a page with your name on it is kept by mistake, the next visitor gets to see it.

### Check
- Look at the headers of a big website's answer, and count the machines that left their name.
- Ask for the same picture twice, and watch the cache header turn from MISS to HIT.
- On your own site, find out which address its log holds: the visitor's or the edge's.

### Wrong
- 502 or 504 | The front machine is fine. The one behind it gave a broken answer, or none in time.
- 403, on a page that you have never seen before | The filter refused you. Its log has the name of the rule.
- Every visitor has the same address | You are logging the edge. Take the address from the header, but only if your own edge put it there, as anybody can write one.
- Somebody sees another person's account | A private page was kept as if it were public. Send no-store with every page that needs a sign-in.

### Find
The site's files on Linux | /var/www/html | Linux | path | A common place. The root line in the nginx settings has the real one.
The site's files on Windows | %SystemDrive%\inetpub\wwwroot | Windows | path | Compare the dates with your last release. A newer file needs a reason.
The balancer's log at AWS | The S3 bucket that you chose | AWS | store | It is off until you turn it on.

## navigation-commit
also: commit, redirect, MIME, origin, CSP, COOP, COEP, sandbox, renderer, site isolation, browser process model, navigation commit, origin versus site, same-origin policy, CSP COOP COEP, MIME sniffing, nosniff, security headers, content security policy
links: attack-cross-site-scripting, attack-drive-by-download, attack-browser-credential-and-session-theft
source: Chromium, the life of a navigation | https://chromium.googlesource.com/chromium/src/+/refs/heads/main/docs/navigation.md
source: Chromium, one process for each site | https://chromium.googlesource.com/chromium/src/+/main/docs/process_model_and_site_isolation.md
source: MDN, the same origin | https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy
source: MDN, Content Security Policy | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
source: MDN, nosniff | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options
source: MDN, cutting the link to other windows | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Opener-Policy
source: MDN, only what agrees to be loaded | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Embedder-Policy

The first lines of the answer have arrived. Before it draws anything, the browser decides what this is, whether to show it, and which process should run it.

Every tab may be running code from a stranger. The borders that are drawn here keep one website from reading your mail in another. A site can make them stronger with a few lines in its answer.

### Steps
who: web = Website | has answered | server
who: core = The browser itself | in charge | shield
who: page = The page's process | locked in | app

web > core: The headers
They come before the page, and they settle most of what happens next.
see: F12, Network, click the first line, then Response Headers.

core > core: A page, a file or nothing?
A redirect starts the trip again with a new address. An attachment becomes a download. A 204 means that there is nothing to show, so the old page stays.
see: Tick Preserve log in Network, and visit http:// something. The redirects stay in the list.

core > core: "Who should run it?"
On a computer, Chrome gives every website a process of its own. If a page breaks out of its own code, it finds nothing there from any other site.
see: Press Shift and Esc in Chrome. Its task manager lists the processes, with the sites in them.

core > page: "This is yours"
The page now has an origin: https, the name and the port together. A script can only read what comes from the same origin.
see: Type origin in the Console of F12.

page > core: "I have it"
Only now is the old page gone. The browser changes its security notes and its history to match the new one.
quiet: Chrome writes the visit to its history, on your own computer. The website knows nothing of all this.

### Inside
title: Headers that guard a page
{1:Content-Type: text/html; charset=utf-8}
{2:X-Content-Type-Options: nosniff}
{3:Content-Security-Policy: script-src 'self'}
{4:Cross-Origin-Opener-Policy: same-origin}
{5:Cross-Origin-Embedder-Policy: require-corp}
{6:Content-Disposition: attachment}

1. What it is
If this line is missing, the browser may look at the first bytes and guess. An uploaded picture could then be taken for a page.

2. Do not guess
The browser has to believe the line above. A script or a style sheet with the wrong label is refused.

3. Whose scripts may run
Only this site's own files, in this example. A script that an attacker slips into the page does not run. It is a safety net, and no excuse for letting one in.

4. Cut the string
A page that opens another in a new window normally keeps hold of it. This line cuts that link between different sites.

5. Only what agrees to it
Everything that the page loads from elsewhere has to say that it may be used here.

6. Save, do not show
This one is for files. The browser offers a download, and the page on the screen stays where it is.

### Check
- Read the security headers of a site that you look after. The three to start with are the first three in the drawing above.
- Open the Console in F12 on a few websites. Refused scripts are listed there, with the rule that refused them.
- Work out whether two addresses have the same origin. Another port or another name in front is enough to make them strangers.

### Wrong
- A page is downloaded instead of shown | The label is wrong, or the website asked for a download.
- A page has lost its looks, or a button does nothing | A rule refused the style sheet or the script. The Console names it.
- A sign-in window closes, and the page never notices | The link between the two windows was cut by a header.

### Find
Refused files and scripts | F12, then Console | Any | setting | A site can also ask for reports, with report-to in its policy.
One process for each site | chrome://process-internals | Any | setting | Shows whether Site Isolation is on.
Scripts blocked by your company | HKLM\SOFTWARE\Policies\Microsoft\Edge\JavaScriptBlockedForUrls | Windows | registry | One site to a line. Chrome has the same key under Google\Chrome.

## rendering-pipeline
also: HTML parser, DOM, CSSOM, JavaScript, layout, reflow, paint, raster, composite, GPU, event loop, browser event loop, tasks and microtasks, critical rendering path, DOM CSSOM, layout paint raster composite, GPU compositor, preload scanner, defer, async, long task
links: attack-cross-site-scripting, attack-supply-chain-compromise, attack-drive-by-download
source: MDN, how browsers work | https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work
source: MDN, from code to screen | https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path
source: MDN, scripts that wait | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script
source: Chrome, how it draws | https://developer.chrome.com/docs/chromium/renderingng-architecture
source: MDN, tasks and microtasks | https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide
source: web.dev, pages that jump | https://web.dev/articles/cls

What arrived is only text. The browser turns it into boxes, works out where each one goes, and colours them in, many times a second while you scroll.

One thread does nearly all of this, and it runs the page's scripts as well. That is why a single slow script can freeze a whole page. It is also why a script from somebody else has the run of the place.

### Steps
who: net = Network | sends it in pieces | globe
who: main = Main thread | reads and runs | gear
who: comp = Second thread | the compositor | app
who: gpu = Graphics | colours it in | sensor

net > main: The first piece of HTML
The browser does not wait for the rest. Every tag becomes a branch on a tree, the DOM.
see: F12, then Elements. That is the tree, as it is now.

main > net: "I will need these too"
A second reader runs ahead through the text and asks for the style sheets, scripts and pictures that it finds.
see: In Network, the Initiator column says who asked for each file.

main > main: Stop, a script
An ordinary script may change the page, so reading stops until it has run. With defer or async on the tag, reading carries on while the script is fetched.
see: Look at the start of a page's source, and see how many scripts have neither word.

main > main: Looks, then places
The style sheets say how things look, and layout works out their size and position. Until the style sheets are in, the browser shows nothing.
see: Resize the window slowly. Every change of width means a new layout.

main > comp: A list of things to paint
This is not a picture yet. It is a list of orders: a box here, this text there.
quiet: The main thread is free again after this, and can listen to you.

comp > gpu: Tiles, and then a picture
The page is cut into tiles, and the ones near the screen are coloured first. Then they are put together and shown.
see: In F12, open the Rendering tab and tick Paint flashing. Whatever is painted again flashes green.

comp > gpu: You scroll
The tiles only have to move. The main thread is not needed for that, so scrolling can stay smooth while a script is busy.
see: On a heavy page, scroll while it loads. It moves, even when buttons do not react yet.

### Inside
title: In which order do these lines run?
{1:console.log("one")}
{2:setTimeout(() => console.log("four"))}
{3:Promise.resolve().then(() => console.log("three"))}
{4:console.log("two")}

1. First: at once
Ordinary code runs from top to bottom, and nothing can interrupt it.

2. Last: a new task
Even without a delay, this joins the back of the queue. Clicks and timers wait in the same way.

3. Third: a microtask
This runs as soon as the present code is done, before the next task gets its turn.

4. Second: still the same code
Only when this line has run does the browser look at its queues. If the code were slow, the page would be frozen until now.

### Check
- Paste the four lines above into the Console of F12, and see whether you had the order right.
- In F12, open Performance, record a page as it loads, and look for the long blocks.
- Turn JavaScript off in the browser's site settings and reload. What is left is what the HTML alone gives.

### Wrong
- A white page for seconds | The browser is waiting for a style sheet or a script at the top of the page.
- You can see the page, but it does not react | A script has the main thread. Anything over 50 milliseconds counts as a long task.
- Things jump just as you want to click | A picture or an advert came in late, and nobody had kept a space for it.

### Find
What takes the time | F12, then Performance | Any | setting | Yellow is script, purple is layout, and green is painting.
What the page is now | F12, then Elements | Any | setting | View source shows what was sent, and this shows what scripts made of it.
How the graphics card is used | chrome://gpu | Any | setting | Says so when the browser has to draw without it.

## browser-evidence
also: DevTools, HAR, DNS logs, packet capture, proxy logs, firewall, CDN, WAF, trace ID, HAR evidence, browser network timing, TTFB, five tuple, NAT correlation, clock skew, first divergent state, NetLog, website not loading
links: service-dns, service-http-proxy, service-https-tls, attack-log-clearing-and-defence-impairment
events: sysmon-3, sysmon-22, ref-network-telemetry-zeek, ref-network-telemetry-packet-capture-and-wireshark
source: Chrome, the Network panel | https://developer.chrome.com/docs/devtools/network/reference
source: Chromium, recording what the network did | https://www.chromium.org/for-testers/providing-network-details/
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html
source: Zeek, one connection in two logs | https://docs.zeek.org/en/master/logs/ssl.html
source: nginx, its log format | https://nginx.org/en/docs/http/ngx_http_log_module.html
source: W3C, a file of web requests | https://w3c.github.io/web-performance/specs/HAR/Overview.html

One visit leaves a line in several logs, and no log has the whole story. Put side by side, in order of time, they show how far the visit got.

Look for the last record that is there and the first one that is missing. The fault, or the attacker's change, lies between those two. That saves you from guessing, and from blaming the network every time.

### Steps
who: app = Browser | 10.0.4.12 | app
who: dns = DNS server | knows the names asked | server
who: net = Your network | sensor and firewall | radar
who: web = Website | knows what was asked for | globe

app > dns: Start: the name
Begin with this log. The answer gives you the number to look for in the next log.
log: dns | Zeek dns.log | on your network
id.orig_h = 10.0.4.12
query = www.example.com
answers = 192.0.2.44 ~ - ! The trail ends here. No later log will have this visit.

app > net: +35 ms: the connection
Two addresses, two ports and the protocol: these five together point to one connection.
log: net | Zeek conn.log | on your network
uid = CHhAvVGS1DHFjwGM9
id.orig_p = 51514
id.resp_h = 192.0.2.44
conn_state = SF ~ S0 ! The name was fine, and the connection was not. Ask whoever runs the firewall.

app > net: +70 ms: the greeting
Zeek gives one connection the same uid in all its logs, so you can follow it from one to the next.
log: net | Zeek ssl.log | on your network
uid = CHhAvVGS1DHFjwGM9
server_name = www.example.com
established = T ~ F ! They connected, and could not agree. Suspect the certificate, or a proxy in between.

net > web: +111 ms: the request
The website's log has your company's public address, not yours. Only the firewall's list, with the time and the port, can join the two.
log: web | nginx access log | on the web server
remote_addr = 198.51.100.7
request = GET /shoes?size=9 HTTP/2.0
status = 200 ~ 502 ! Your side did all it could. The fault is behind the website's front door.

web > app: +323 ms: the answer
Only the browser knows what you saw: what came in, what was refused, and how long it took.
see: F12, then Network. If it was not open at the time, load the page again.

### Inside
title: One request, as the Timing tab shows it
  1 ms  {1:Queueing}
 18 ms  {2:DNS Lookup}
 41 ms  {3:Initial connection}
 23 ms  {4:SSL}
212 ms  {5:Waiting for server response}
 34 ms  {6:Content Download}

1. In the queue
Something more urgent goes first. With HTTP/1.1, it may also be that all six connections to that site are in use.

2. Finding the number
This line is missing if the answer was still in memory. When it is long, look at your DNS server.

3. Getting through
One trip there and back, plus the time for encryption. A long one means that the website is far away, or that packets were lost.

4. Agreeing on a secret
This is a part of the line above, not an extra.

5. Waiting for the website
One trip, and the time the website needed to think. This is the usual place for a slow page, and no faster internet line will cure it.

6. Bringing it in
A long one is a large file or a slow line. It can also be a browser that is too busy to read.

### Check
- Before you test, tick Preserve log and Disable cache in Network. Otherwise the start of the story is missing.
- Write down the exact time, with the time zone, and your own address. Nobody can search a log without them.
- To pass on what you saw, use Export HAR (sanitized). The other kind has your cookies in it, and they are as good as your password.

### Wrong
- The times in two logs do not match | One clock is wrong, or one log uses UTC and the other local time. Find an event that is in both, and work out the difference.
- The website has no record of you at all | You got a saved copy, or something in front of it answered. Look at the edge and at the proxy.
- The fault has gone when you look | An old copy or a remembered name was thrown away. Next time, record first and mend afterwards.

### Find
Everything Chrome's network did | chrome://net-export | Any | setting | Start it, repeat the fault, then stop. The file can hold private details.
Names that were asked for on Windows | Microsoft-Windows-DNS-Client/Operational | Windows | store | Event 3008 has the answer. The log is off until you turn it on.
A recording of the packets on Windows | pktmon start --capture | Windows | command | Comes with Windows. Turn the result into a file for Wireshark with pktmon etl2pcap.
