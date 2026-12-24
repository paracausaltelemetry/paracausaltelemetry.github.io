# Mail

reviewed: 2026-12-24

## smtp
ports: 25, 465, 587
also: email, mail server, Postfix, Exchange, open relay, submission, SPF, DKIM, DMARC
attack: T1566, T1114, T1071.003, T1048.003
events: ref-network-telemetry-zeek, ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-phishing, attack-business-email-compromise, fundamentals-email-delivery, service-imap
source: RFC 5321, SMTP | https://www.rfc-editor.org/rfc/rfc5321
source: RFC 6409, sending your own mail | https://www.rfc-editor.org/rfc/rfc6409
source: Postfix, who may send through you | https://www.postfix.org/SMTPD_ACCESS_README.html
source: Zeek, the SMTP log | https://docs.zeek.org/en/master/scripts/base/protocols/smtp/main.zeek.html

SMTP carries email from your computer to your mail server, and from there to other people's.

By itself it believes whatever name the sender gives, which is why fake email is so easy. A stolen mailbox, or a server that passes on mail for strangers, will be used to send spam until everybody blocks you.

### Steps
who: you = Mail program | has a message to send | laptop
who: out = Your mail server | sends for you | server
who: in = Their mail server | receives | mail

you > out: "I am r.lopez, please send this"
Your own mail goes in on port 587 or 465, and only after you sign in.
log: out | Mail log | on your mail server
sasl_username = r.lopez
client = laptop-07.corp.example[10.0.4.12] ~ unknown[198.51.100.40] ! Not a place where this person works.

out > in: "I have mail for you"
Servers talk to each other on port 25. They look up the address of the other in DNS.
log: in | Zeek smtp.log | on your network
helo = mail.corp.example
mailfrom = r.lopez@corp.example
rcptto = a.khan@customer.example ~ 480 addresses ! One message, sent to people this person has never written to.

in > out: "250, accepted"
Before it says so, the other side may check that you are allowed to send for that name.
log: in | Zeek smtp.log | on your network
last_reply = 250 2.0.0 OK ~ 550 5.7.1 rejected by policy ! A few are ordinary. Hundreds mean that others now see you as a source of spam.
tls = T ~ F ! The message crossed the internet for anybody to read.

### Check
- Count the messages from each person for each hour. A stolen mailbox sends hundreds.
- Look for computers other than your mail servers that connect out on port 25.
- Test your server from outside, to be sure that it refuses to pass on mail between strangers.

### Normal
Steady in office hours. Newsletters and invoices go out in large batches, from the same system on the same days.

### Stop
- Publish SPF, DKIM and DMARC records, so that others can turn away mail that only pretends to be from you.
- Block port 25 to the internet for everything but your mail servers.
- Ask for a second factor on every mailbox.

### Find
The log | /var/log/mail.log or /var/log/maillog | Linux | path | Follow one message by its queue number.
Waiting mail | mailq | Linux | command | A long queue of strange messages means that somebody is sending through you.
In Exchange | Get-MessageTrackingLog | Windows | command | In Microsoft 365, use the message trace.

## imap
ports: 143, 993
also: IMAPS, mailbox, Dovecot, email client
attack: T1114.002, T1110.003, T1078
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: attack-password-spraying, attack-business-email-compromise, service-pop3, service-smtp
source: RFC 9051, IMAP | https://www.rfc-editor.org/rfc/rfc9051
source: RFC 8314, mail inside TLS | https://www.rfc-editor.org/rfc/rfc8314
source: Dovecot, its settings and log format | https://doc.dovecot.org/2.3/settings/core/
source: Microsoft, the end of plain passwords | https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-basic-authentication-exchange-online

IMAP lets a mail program read a mailbox that stays on the server, so your phone and laptop show the same messages.

A mailbox opens other doors, because password resets arrive there. IMAP often asks for a password and nothing else, so attackers use it to go round the second factor on the website.

### Steps
who: you = Mail program | on your phone | phone
who: srv = Mail server | keeps every message | mail

you > srv: Connect on port 993
The whole conversation is encrypted from the start.
log: srv | Zeek ssl.log | on your network
id.resp_p = 993 ~ 143 ! Here the encryption is optional, and may never be switched on.
server_name = mail.corp.example

you > srv: "I am r.lopez"
The server checks the password, and usually has no way to ask for a code.
log: srv | Dovecot login line | on the mail server
user = <r.lopez>
method = PLAIN
rip = 203.0.113.20 ~ 198.51.100.40 ! One address, trying one password on every name in the company.
TLS = TLS

you > srv: "Anything new?"
The program fetches headers first, then the messages you open.
quiet: The server notes how much was sent when the program signs out. ~ A whole mailbox was copied in one go. The sign-out line shows it, as the number of bytes sent is close to the size of the mailbox.

### Check
- Find people who sign in over IMAP but have always used the website.
- Group the failures by address. One failure each for two hundred people is a spray.
- After a break-in, look at forwarding rules too. They keep working after the thief is gone.

### Normal
Each phone keeps a connection open all day, and comes back every time the network changes.

### Stop
- Turn IMAP off for everybody who does not need it.
- Where it stays, use modern sign-in in place of a password. Microsoft 365 now insists on it.
- Close port 143, or refuse passwords there until the encryption is on.

### Find
Sign-ins | journalctl -u dovecot | Linux | command | Look for "Login:" and "auth failed".
The setting | doveconf ssl disable_plaintext_auth | Linux | command | Newer versions call the second one auth_allow_cleartext.
In Exchange | Get-CASMailbox -ResultSize Unlimited | Windows | command | ImapEnabled shows who may use it.

## pop3
ports: 110, 995
also: POP3S, Post Office Protocol, mailbox download
attack: T1114.002, T1110, T1040
events: ref-cloud-saas-email-microsoft-365-and-entra-telemetry
links: service-imap, attack-brute-force-and-password-guessing, artefact-pst-ost-and-mbox-email-stores
source: RFC 1939, POP3 | https://www.rfc-editor.org/rfc/rfc1939
source: RFC 8314, mail inside TLS | https://www.rfc-editor.org/rfc/rfc8314
source: Dovecot, its settings and log format | https://doc.dovecot.org/2.3/settings/core/

POP3 is the older way to collect mail. The program downloads each message, and then usually deletes it from the server.

Few people need it any more, so nobody watches it. A thief can use it to empty a mailbox, and the owner may see only that old mail has gone.

### Steps
who: you = Mail program | collects the post | laptop
who: srv = Mail server | holds it until then | mail

you > srv: "USER r.lopez", then "PASS ..."
Two short lines. On port 110 anybody listening can read both.
log: srv | Dovecot login line | on the mail server
user = <r.lopez>
rip = 10.0.4.12 ~ 203.0.113.140 ! A country where you have no staff.
TLS = TLS ~ (missing) ! The password was sent in the clear. Change it.

you > srv: "How many? Send me number 1"
It takes them one after another.
quiet: No line is written for each message. ~ A burst of data at four in the morning is a mailbox being emptied.

you > srv: "Delete them. Goodbye"
Messages are removed only when the program says goodbye properly.
log: srv | Dovecot sign-out line | on the mail server
retr = 3/48213 ~ 18442/9126805504 ! Eighteen thousand messages in one visit.
del = 3/3 ~ 0/18442 ! Copied and left in place, so that the owner notices nothing.

### Check
- List everybody who has used it in the last month. The list is often empty.
- For each one, find out which program it is. Old scanners and ticket systems are the usual answer.
- Compare how much was fetched with the size of the mailbox.

### Normal
One program, one address, the same number of minutes between visits.

### Stop
- Turn it off for the whole company, and wait to see who asks.
- If one system needs it, allow port 995 only, and from that system's address.

### Find
Sign-ins | journalctl -u dovecot, then look for "pop3" | Linux | command | The sign-out line has the counts.
In Exchange | Get-CASMailbox -ResultSize Unlimited | Windows | command | PopEnabled shows who may still collect mail this way.
