# Web

reviewed: 2026-12-24

## http
ports: 80, 8080
also: web server, Apache, nginx, IIS, HTTP/1.1, HTTP/2, access log
attack: T1190, T1071.001, T1505.003, T1040
events: ref-network-telemetry-zeek, ref-network-telemetry-proxy-and-secure-web-gateway-logs
links: attack-web-shell, attack-sql-injection, attack-path-traversal, service-https-tls, fundamentals-http
source: RFC 9110, HTTP | https://www.rfc-editor.org/rfc/rfc9110
source: Apache, its log files | https://httpd.apache.org/docs/2.4/logs.html
source: nginx, its log format | https://nginx.org/en/docs/http/ngx_http_log_module.html
source: Microsoft, the IIS log | https://learn.microsoft.com/en-us/windows/win32/http/w3c-logging

HTTP is how a browser asks a web server for a page, and how most programs talk to each other. One question, one answer.

It is the part of your company that everybody in the world may touch. Without encryption, anyone on the way can read it and change it, passwords included.

### Steps
who: you = Browser | wants a page | laptop
who: srv = Web server | nginx, Apache or IIS | server
who: app = The website's code | builds the page | app

you > srv: "GET /products?id=7"
A request is a verb, an address, and some notes about the browser.
log: srv | nginx access log | on the web server
remote_addr = 203.0.113.20
request = GET /products?id=7 HTTP/1.1 ~ GET /products?id=7%20UNION%20SELECT%201,2-- HTTP/1.1 ! Database commands inside a web address.
http_user_agent = Mozilla/5.0 (Windows NT 10.0; Win64; x64) ~ sqlmap/1.8 ! Some tools give their name. Most can lie about it.

srv > app: "Can you make this page?"
Plain files are sent straight back. For anything else, the server runs some code.
quiet: The web server's log does not see inside the code. ~ If the web server starts a command shell, something is very wrong. Look for sh or cmd.exe with the web server as its parent.

srv > you: "200 OK", and the page
Every answer has a number. 200 is fine, 404 is not found, 500 means that the code broke.
log: srv | nginx access log | on the web server
status = 200 ~ 500 ! The code broke while it was being poked. That often means that the attack is close to working.
body_bytes_sent = 5120 ~ 8841200 ! A page of this kind is five kilobytes. This one was eight megabytes.

### Check
- Group the 404s by visitor. One visitor with thousands is trying doors.
- Look for POST requests to files that nobody remembers putting there, above all in upload folders.
- For anything odd, read every line from the same visitor for the hour before and after.

### Normal
More robots than people. Search engines, uptime checks and scanners visit all day, and scanners ask for things you do not have.

### Stop
- Send everybody to HTTPS, and keep port 80 only to redirect them.
- Update the website's code and its plug-ins as often as the server itself.
- Run the web server with an account that cannot write to its own pages.

### Find
The pages on Linux | /var/www/html | Linux | path | The usual place. The settings may name another.
The pages on Windows | %SystemDrive%\inetpub\wwwroot | Windows | path | IIS keeps its logs in inetpub\logs\LogFiles.
The logs | /var/log/nginx/access.log or /var/log/apache2/access.log | Linux | path | On Red Hat systems, /var/log/httpd/access_log.
The settings | /etc/nginx/nginx.conf or /etc/apache2/sites-available/ | Linux | path | Lists each site, and where its files are.

## https-tls
ports: 443
also: TLS, SSL, certificate, SNI, HSTS, JA4, QUIC, HTTP/3
attack: T1573.002, T1071.001, T1557, T1588.004
events: ref-network-telemetry-zeek, sysmon-3
links: attack-c2-beaconing, attack-on-path-attack, service-http, fundamentals-tls
source: RFC 8446, TLS 1.3 | https://www.rfc-editor.org/rfc/rfc8446
source: RFC 8996, the end of TLS 1.0 and 1.1 | https://www.rfc-editor.org/rfc/rfc8996
source: RFC 6797, HSTS | https://www.rfc-editor.org/rfc/rfc6797
source: Zeek, the TLS log | https://docs.zeek.org/en/master/scripts/base/protocols/ssl/main.zeek.html

HTTPS is the web inside an encrypted tunnel, called TLS. The website shows a certificate to prove its name, and nobody in between can read what follows.

The padlock means that the line is private. It does not mean that the website is honest, and most fake sites and malware use it as well.

### Steps
who: you = Browser | wants a secure page | laptop
who: srv = Website | has a certificate | server

you > srv: "Hello, I want www.example.com"
The name goes first, in the clear, because one server may hold many sites.
log: srv | Zeek ssl.log | on your network
id.orig_h = 10.0.4.12
server_name = www.example.com ~ (empty) ! No name given. Browsers send one, and simple malware that connects to a bare address does not.
version = TLSv13 ~ TLSv10 ! Retired in 2021. Something very old, or very careless.

srv > you: "This is me", signed
The certificate is checked against a list of signers that your computer trusts. In TLS 1.3 this part is already encrypted.
log: srv | Zeek ssl.log | on your network
established = T
validation_status = ok ~ self signed certificate ! It signed its own certificate. Fine for a printer, and strange for a website.

you > srv: The page, and everything else
From outside you can see how much, how often and to whom. Nothing more.
log: srv | Zeek conn.log | on your network
orig_bytes = 4120 ~ 912004331 ! More went out than came in. Reading a website is the other way round.
resp_bytes = 884120 ~ 20418

### Check
- Look for the same small visit at even intervals, to a name that few others use.
- Make a list of your own certificates, with the date each one runs out.
- For a strange name, see when the certificate was first issued. A day old is a bad sign.

### Normal
Nearly all web traffic, to thousands of names. Phones and browsers also use HTTP/3, which is the same thing over UDP on this port.

### Stop
- Turn off everything older than TLS 1.2.
- Switch on HSTS, so that browsers refuse to visit you without encryption.
- Let a tool renew your certificates, as forgotten ones cause more trouble than thieves.

### Find
A site's certificate | openssl s_client -connect www.example.com:443 -servername www.example.com | Linux | command | Shows the certificate and the version agreed.
Certificates on Windows | Cert:\LocalMachine\My | Windows | path | Browse it in PowerShell, like a folder.
The keys on Linux | The ssl_certificate_key line in /etc/nginx/ | Linux | path | Whoever has this file can pretend to be your website.
