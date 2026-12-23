# Websites and APIs

reviewed: 2026-12-23

## sql-injection
attack: T1190
tools: *sqlmap
links: service-postgresql, service-microsoft-sql-server, service-mysql-mariadb, service-http, attack-authentication-bypass, artefact-database-backups-and-dumps
source: OWASP, preventing SQL injection | https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
source: nginx, what the access log can hold | https://nginx.org/en/docs/http/ngx_http_log_module.html
source: PostgreSQL, logging | https://www.postgresql.org/docs/current/runtime-config-logging.html
source: MITRE ATT&CK, Exploit Public-Facing Application | https://attack.mitre.org/techniques/T1190/

A website builds a question for its database out of what you type. If it glues your words straight in, you can type a piece of the question yourself, and change what is asked.

One careless search box can give away every customer, order and password in the database. It is among the oldest web flaws, and it still turns up in new code.

### Steps
who: me = Attacker | with a browser | laptop
who: web = Website | builds the question | globe
who: db = Database | answers what it is asked | db

me > web: Type a single quote
If the page breaks, the quote reached the database as part of the question.
log: web | nginx access log
request = GET /product?id=7' HTTP/1.1 ! A quote where a number belongs.
status = 500 ! An error, not a "not found". The question no longer made sense.

web > db: A question with a hole in it
The website wrote: find the product whose id is '7''. The database cannot read that.
log: db | PostgreSQL log
error_severity = ERROR
message = unterminated quoted string at or near "'7''" ! The database is telling you exactly what is wrong.
query = SELECT * FROM products WHERE id = '7''

me > web: Ask for something else
Now they add a second question, with the word UNION: "and also give me the users".
log: web | nginx access log
request = GET /product?id=7'%20UNION%20SELECT%20email,password%20FROM%20users-- HTTP/1.1 ! Database words in a web address.
http_user_agent = sqlmap/1.8.4#stable ! A tool for doing this. Few attackers bother to hide the name.
status = 200
body_bytes_sent = 4182330 ! This page is normally 12 KB.

### Check
- Look at the size of the answers. Large ones mean that data left, and an error means that it was only a try.
- Read the database's own log for the same second, to see what was really asked.
- Find the line of code that glues text into a question, and look for others like it.

### Normal
Scanners try this on every website on the internet, all day. A quote and an error means little until an answer comes back large or late.

### Stop
- Use prepared statements, where the question and the typed words are sent separately. This ends the problem.
- Give the website's database user only the tables it needs, and no right to change their structure.
- A web application firewall buys you time. It does not fix the hole.

### Find
Tries in the web log | grep -iE "union(%20|\+| )+(all|select)|information_schema|sleep\(" /var/log/nginx/access.log | Linux | command | Forms sent with POST do not show their contents here.
Failed questions | log_min_error_statement = error, in postgresql.conf | Linux | path | Writes down the question that failed. This is the default.

## cross-site-scripting
attack: T1059.007
links: service-http, artefact-browser-cookies-and-session-stores, attack-session-hijacking, attack-cross-site-request-forgery
source: OWASP, preventing cross-site scripting | https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
source: Mozilla, cookie settings | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
source: MITRE ATT&CK, JavaScript | https://attack.mitre.org/techniques/T1059/007/

A website shows other people something you typed. If it does not make it safe first, you can type a small program, and it will run in the browser of everyone who looks.

The program runs as if the website had written it. It can do whatever the person looking can do, such as change their email address or read their messages. If that person is an administrator, so are you.

### Steps
who: me = Attacker | writes a comment | user
who: web = Website | stores it and shows it | globe
who: adm = Administrator | reads the comments | user

me > web: Leave a comment, with a script inside
The website saves it like any other.
log: web | nginx access log
remote_addr = 203.0.113.18
request = POST /comments HTTP/1.1
status = 201
then: The text of the comment is not in this log. Look in the database, or in your application's own log.

web > adm: Show the page
The administrator's browser finds a script in the page and runs it. It cannot tell who wrote it.
quiet: This happens inside the browser, where your server cannot see it.

adm > web: Do as the script says
The browser quietly sends a request as the administrator.
log: web | nginx access log
remote_addr = 10.0.4.30 ! The administrator's real address, and a genuine session.
request = POST /admin/users HTTP/1.1
http_referer = https://shop.example/product/7 ! It was sent from a product page. The form for adding users is somewhere else.

### Check
- Find the text in the database, and see who wrote it and when.
- List everybody who opened that page, and what their accounts did in the next minute.
- Look for actions with the wrong page as referer.

### Normal
People paste code into forums and support forms without meaning any harm. If the website shows it as plain text, all is well.

### Stop
- Turn special characters into harmless text whenever you show something a person typed. Modern frameworks do so unless you tell them not to.
- Add a Content Security Policy, which lets only your own scripts run.
- Mark session cookies HttpOnly, so that a script cannot read them.

### Find
Saved scripts | Search the database for "<script", "onerror=" and "javascript:" | Any | store | Look in names, addresses and file names as well as comments.
Blocked scripts | Reports from your Content Security Policy | Any | log | Set up "report-to" and the browsers will tell you.

## cross-site-request-forgery
attack: T1190
links: service-http, artefact-browser-cookies-and-session-stores, attack-cross-site-scripting, attack-session-fixation
source: OWASP, preventing request forgery | https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
source: PortSwigger, CSRF | https://portswigger.net/web-security/csrf
source: Mozilla, cookie settings | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie

You are signed in to your bank in one tab, and open a stranger's page in another. That page makes your browser send a request to the bank, and your browser helpfully adds your cookie.

The bank sees a real customer with a real session. The attacker never learns the password or the cookie, and does not need to.

### Steps
who: you = r.lopez | signed in to the shop | user
who: bad = Attacker's page | looks harmless | globe
who: web = Shop | trusts your cookie | globe

you > bad: Open a link
It is a competition, or a picture of a cat.
quiet: The shop knows nothing of this page.

bad > you: "Send this form"
Hidden in the page is a form that is addressed to the shop. It is sent by itself.
quiet: Nothing appears on the screen, or a page flashes past.

you > web: Change my email address
Your browser sends it, cookie and all.
log: web | nginx access log
remote_addr = 10.0.4.52
request = POST /account/email HTTP/1.1
http_referer = https://win-a-phone.example/ ! The request began on another website. The shop's own form would show the shop.
status = 302

web > web: Done
The next password reset goes to the attacker.
log: web | Your application's own log
user = r.lopez
action = email changed
new value = a91x@mail.example

### Check
- List changes to accounts whose referer is another website, or is missing.
- Look at what followed: a changed email address, then a password reset, is somebody taking over.
- See if other customers came from the same page.

### Normal
Payment providers and single sign-on do send people back to you from another site. Those addresses are known, and few.

### Stop
- Put a secret, one-time value in every form, and refuse requests without it. Most frameworks have this built in.
- Set session cookies to SameSite=Lax or Strict, so that other websites cannot use them.
- Ask for the password again before changing an email address or sending money.

### Find
Requests from elsewhere | grep "POST /account" access.log and leave out your own address | Linux | command | The referer is the last but one part of each line.
Is the cookie protected? | Developer tools, then Application, then Cookies | Any | command | Read the SameSite column.

## path-traversal
attack: T1083, T1190
links: service-http, attack-file-inclusion, artefact-environment-files-and-application-configuration-secrets
source: OWASP, path traversal | https://owasp.org/www-community/attacks/Path_Traversal
source: PortSwigger, path traversal | https://portswigger.net/web-security/file-path-traversal
source: nginx, what the access log can hold | https://nginx.org/en/docs/http/ngx_http_log_module.html

A website sends you a file by name, such as report.pdf. The attacker asks for "../../../etc/passwd" instead. Each "../" means "go up one folder", so they climb out of the one they were meant to stay in.

They can read any file the website can read. That often includes its settings, with the database password in them.

### Steps
who: me = Attacker | with a browser | laptop
who: web = Website | hands out files | globe
who: disk = Server's disk | settings and secrets | db

me > web: Climb out of the folder
The dots are often written in code, as %2e%2e%2f, to slip past simple checks.
log: web | nginx access log
request = GET /download?file=..%2f..%2f..%2f..%2fetc%2fpasswd HTTP/1.1 ! Four folders up, then a system file.
status = 200 ! It worked. A 400 or 404 would mean that it did not.
body_bytes_sent = 1874 ! About the size of that file.

web > disk: Read whatever was asked for
The website adds the name to its folder and opens the result.
log: disk | Audit log, a watched file
exe = /usr/bin/python3.12
name = /etc/passwd ! Many programs read this one. On its own, it proves little.
auid = unset ! No person was signed in. It was a service.
then: Only with an audit rule. A better file to watch is one that nothing should read.

me > web: Now something useful
A system file proves that it works. The next request is for the secrets.
log: web | nginx access log
request = GET /download?file=../../app/.env HTTP/1.1 ! The website's own settings.
status = 200

### Check
- List every request with dots in it that got a 200. Those are the files they have.
- Change each password and key in those files.
- Look for the same address signing in somewhere with what it found.

### Normal
Scanners try the same few paths on every site. A long list of 404s from one address is only weather.

### Stop
- Do not use names from the visitor at all. Give each file a number, and look the name up yourself.
- If you must, work out the full path first, and check that it still begins with the right folder.
- Run the website as a user that can read very little.

### Find
Tries that worked | grep -E "(\.\.|%2e%2e)(/|%2f|\\\\)" access.log, keeping status 200 | Linux | command | Add -i, as the codes come in capitals as well.
Which files does the website open? | lsof -p with the website's process number | Linux | command | What it has open now, not what it read earlier.

## file-inclusion
attack: T1190, T1059
links: service-http, attack-path-traversal, attack-web-shell
source: OWASP, testing for file inclusion | https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/07-Input_Validation_Testing/11.1-Testing_for_File_Inclusion
source: MITRE ATT&CK, Exploit Public-Facing Application | https://attack.mitre.org/techniques/T1190/
source: nginx, what the access log can hold | https://nginx.org/en/docs/http/ngx_http_log_module.html

Some websites build a page by loading another file, picked by a word in the address, such as ?page=about. The attacker picks the file. The website does not just show it, it runs it.

That is the difference from path traversal. Reading a file leaks a secret, but running one hands over the server.

### Steps
who: me = Attacker | with a browser | laptop
who: web = PHP website | loads pages by name | globe
who: far = Attacker's website | holds a script | server

me > web: Ask for a file that is not a page
It is the server's own list of users. If it appears in the page, the word goes straight to the disk.
log: web | nginx access log
request = GET /index.php?page=../../../../etc/passwd HTTP/1.1 ! The page parameter should only ever hold a few short words.
status = 200

me > web: Write some code into a log
Their browser's name is a line of PHP. The web server writes it to the access log without a thought.
log: web | nginx access log
http_user_agent = <?php system($_GET['c']); ?> ! No browser is called this.
request = GET / HTTP/1.1

me > web: Now load the log as a page
The website runs the log file, and the attacker's line with it.
log: web | nginx access log
request = GET /index.php?page=../../../../var/log/nginx/access.log&c=id HTTP/1.1 ! A log file used as a page, and a command at the end.
status = 200

web > far: Or load a page from elsewhere
If the settings allow it, the file can even come from the attacker's own website.
log: web | Zeek http.log | on your network
id.orig_h = 10.0.8.5 ! Your web server is the visitor here.
host = files.example
uri = /shell.txt
user_agent = -

### Check
- List every value the page parameter has ever had. Anything with a slash, a dot or "http" is an attack.
- Look for a shell started by php-fpm or the web server at that time.
- Search the website's folders for new files, as a web shell is the usual next step.

### Normal
Old websites do use this design. The values are the names of their own pages, and you can count them.

### Stop
- Keep a fixed list of pages, and refuse any word that is not on it.
- In PHP, keep allow_url_include off, which is now the default.
- Let the website read its own folder and nothing else.

### Find
Is the setting safe? | php -i, then look for allow_url_include and open_basedir | Linux | command | The first should be Off, and the second should name a folder.
Odd values | grep -oE "page=[^& ]+" access.log, sorted and counted | Linux | command | Use your own parameter's name. The strange ones are at the bottom.

## os-command-injection
attack: T1059.004, T1190
events: evt-4688, ref-linux-auditd-and-linux-auditing
links: service-http, attack-web-shell, attack-sql-injection
source: OWASP, defending against command injection | https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
source: Linux audit, what each field means | https://github.com/linux-audit/audit-documentation/blob/main/specs/fields/field-dictionary.csv
source: MITRE ATT&CK, Unix Shell | https://attack.mitre.org/techniques/T1059/004/

A website runs a command on its own server using something you typed, such as "ping" and an address. The attacker types an address, a semicolon, and a command of their own.

They now have a command line on your server. Routers, cameras and other small boxes with web pages suffer from this all the time.

### Steps
who: me = Attacker | with a browser | laptop
who: web = Website | has a "ping" page | globe
who: os = The server | runs what it is given | server

me > web: 8.8.8.8 ; id
The semicolon ends the first command and begins another.
log: web | nginx access log
request = GET /tools/ping?host=8.8.8.8%3Bid HTTP/1.1 ! %3B is a semicolon. No address has one.
status = 200

web > os: Run both
The website passes the whole line to a shell, which does as it is told, twice.
log: os | Audit log, programs started
exe = /usr/bin/id ! A ping page has no need to ask who it is.
proctitle = id
uid = 33 ! The web server's account.
key = webcmd
then: Needs an audit rule for programs started by that account.

me > web: Bring me a way in
The next command fetches a script, or opens a line back to the attacker.
log: os | Zeek conn.log | on your network
id.orig_h = 10.0.8.5 ! The web server is calling out to a stranger.
id.resp_h = 203.0.113.52
id.resp_p = 4444
duration = 1822.7 ! Half an hour. Somebody is typing.

### Check
- List the programs started by the website's account. There should be few, and always the same.
- Read what was typed, with the audit log or your endpoint tool, then look for files left behind.
- Block the address, but rebuild the server too. You cannot know everything that was run.

### Normal
A page that really does run ping will start ping. It will not start sh, curl, id or whoami.

### Stop
- Do not call a shell. Use your language's own library for the job, or pass the parts of the command separately.
- Allow only what you expect: for an address, that means digits, dots and nothing more.
- Stop web servers from making new connections to the internet.

### Find
Shells under a web server | ps -ef --forest | Linux | command | Look for sh, bash or python beneath nginx, apache2, php-fpm or java.
Tries in the log | grep -iE "(%3b|%7c|%60|%24%28|;|\|)(id|whoami|curl|wget|nc)" access.log | Linux | command | The codes are for ; | ` and $(

## server-side-request-forgery
attack: T1190
links: service-aws-ec2-instance-metadata-service, attack-instance-metadata-credential-theft, service-http, attack-xml-external-entity-injection
source: OWASP, preventing SSRF | https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
source: PortSwigger, SSRF | https://portswigger.net/web-security/ssrf
source: Zeek, the HTTP log | https://docs.zeek.org/en/master/scripts/base/protocols/http/main.zeek.html

Some websites fetch a web address for you, to show a preview or import a picture. The attacker gives an address that only the server can reach, and the server goes and gets it.

Your firewall keeps strangers away from the inside. This makes your own web server do the visiting for them.

### Steps
who: me = Attacker | outside the firewall | laptop
who: web = Website | fetches addresses | globe
who: in = Internal server | trusts the inside | server

me > web: "Import a picture from this address"
It is not a picture. It is an address inside your network.
log: web | nginx access log
request = GET /preview?url=http%3A%2F%2F10.0.9.4%3A8080%2Fadmin HTTP/1.1 ! An inside address, sent by somebody outside.
status = 200

web > in: Fetch it
The inside server sees a visit from your web server. That is allowed.
log: in | Zeek http.log | on your network
id.orig_h = 10.0.8.5 ! The web server.
host = 10.0.9.4:8080
uri = /admin ! It has never asked for this page before.
user_agent = python-requests/2.32.3 ! A program fetched it, not a person's browser.

in > me: The answer comes back in the page
The admin page is shown as if it were a preview. In the cloud, the favourite address is 169.254.169.254, which gives out keys.
quiet: Look at body_bytes_sent in the web log to judge how much was seen.

me > web: Try every other address
By changing the number a little each time, they can map your inside network.
quiet: It appears as one visitor and one page, with hundreds of different url values.

### Check
- List all the addresses given to that page. Any that is inside, or is 169.254.169.254, is an attack.
- Look at what the web server connected to in that time, compared with a usual day.
- If it is in the cloud, treat the server's keys as stolen.

### Normal
Link previews and webhooks fetch hundreds of outside addresses. They have no reason ever to fetch an inside one.

### Stop
- Keep a list of the sites it may fetch from. If it must be any site, look up the address first and refuse inside ones.
- Refuse to follow redirects, which are a favourite way round the check.
- Use the firewall to stop the web server reaching anything inside that it does not need.

### Find
Addresses it was given | grep -oE "url=[^& ]+" access.log | Linux | command | Use the real name of the parameter.
Where the server went | http.log and conn.log, where id.orig_h is the web server | Network | log | Compare this week with last week.

## xml-external-entity-injection
attack: T1190
links: attack-server-side-request-forgery, attack-path-traversal, service-http
source: OWASP, preventing XXE | https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html
source: PortSwigger, XXE | https://portswigger.net/web-security/xxe

XML is a way of writing data that lets a document say "insert the contents of this file here". The attacker sends such a document, and the server fills in one of its own files.

It hides in places people forget. Word documents, SVG pictures and SAML sign-ins are all XML inside.

### Steps
who: me = Attacker | sends a document | laptop
who: web = Website | reads XML | globe
who: disk = Server's disk | has the secrets | db

me > web: Upload an order
Two extra lines at the top define a word, "xxe", as the contents of a file on the server.
log: web | nginx access log
request = POST /api/orders HTTP/1.1
status = 400 ! An error is fine for the attacker, if the error repeats what was sent.
body_bytes_sent = 2210 ! Error messages here are normally 90 bytes.
then: The document itself is not in this log.

web > disk: Fill in the blank
The part that reads XML opens the file and puts it where the word was.
quiet: To the server, this is just reading a file. It is not recorded without an audit rule.

web > me: "Unknown product: root:x:0:0..."
The error message quotes the product's name, which is now the whole file.
quiet: If your application logs its errors, the file's contents will be in there too.

web > me: Or say nothing, and call out
If no answer is shown, the document can tell the server to visit the attacker's website, with the secret in the address.
log: web | Zeek http.log | on your network
id.orig_h = 10.0.8.5
host = x7.files.example ! Your server has no business with this name.
uri = /?d=cm9vdDp4OjA6MA== ! The secret, in code.

### Check
- Search saved uploads and errors for the words DOCTYPE and ENTITY.
- See which files the website's account could read, and change the secrets in them.
- Look for connections from the web server to names it has never used.

### Normal
Some older business systems send XML with a DOCTYPE line. Those name a published format, not a file.

### Stop
- Tell the XML reader to refuse DOCTYPE altogether. It is one setting, and it stops all of this.
- Check every library that reads documents, pictures or sign-ins, as each has its own setting.
- Use JSON for new work.

### Find
In requests | grep -E "<!(DOCTYPE|ENTITY)" over saved request bodies | Any | command | Your web firewall may keep these.
In the code | Search for DocumentBuilderFactory, XMLReader, lxml and simplexml_load_string | Any | command | Then look up the safe setting for each one.

## insecure-deserialization
attack: T1190, T1059
tools: ysoserial
events: evt-4688, sysmon-1
links: attack-os-command-injection, attack-web-shell, service-http
source: OWASP, handling serialised data | https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html
source: PortSwigger, insecure deserialization | https://portswigger.net/web-security/deserialization

Programs can pack an object into a string of text, send it, and unpack it later. If the text comes from a visitor, they can pack something of their own that causes trouble as it is unpacked.

The harm is done during the unpacking, before your code has even looked at what is inside. Quite often the result is a command on your server.

### Steps
who: me = Attacker | packs an object | laptop
who: web = Java application | unpacks it | globe
who: os = The server | runs the result | server

web > me: Here is your cookie
It holds packed data. The first letters give the game away: "rO0AB" is Java.
quiet: Any visitor can read their own cookie.

me > web: Here it is back, slightly changed
The new one holds a chain of ordinary objects, picked so that unpacking them runs a command.
log: web | nginx access log
request = POST /account HTTP/1.1
request_length = 9841 ! This request is usually about 700 bytes.
status = 500 ! It fails after the harm is done.

web > os: Unpack
The last link in the chain starts a program.
log: os | Audit log, programs started
exe = /usr/bin/bash
comm = bash
uid = 998 ! The account the Java application runs as.
key = webcmd
then: On Windows, look for event 4688 with java.exe or w3wp.exe as the creator.

web > web: Complain
The application was hoping for one kind of object and got another.
log: web | Your application's own log
message = java.lang.ClassCastException: class java.util.PriorityQueue cannot be cast to class com.shop.Session ! The attacker's object, named in the error.

### Check
- Search the application's log for ClassCastException, InvalidClassException or "unserialize()" errors.
- Match each to the request that caused it, and to any program started in the same second.
- Find out which libraries are installed, as they decide which chains are possible.

### Normal
Errors like these turn up after an upgrade, when old cookies no longer fit. They come from many visitors at once, and no programs are started.

### Stop
- Do not unpack objects from visitors. Send plain data as JSON, and build the objects yourself.
- If you must, sign the text and check the signature before you unpack it, or allow only a short list of types.
- Keep libraries up to date, and remove those you do not use.

### Find
Packed Java | Text that begins rO0AB, or bytes AC ED 00 05 | Any | store | In cookies, hidden form fields and message queues.
Packed PHP and .NET | Text that begins O: and a number, or AAEAAAD | Any | store | Python's pickle often begins with gAS.
In the code | Search for readObject, unserialize, pickle.loads and BinaryFormatter | Any | command | Each one that touches a visitor's data needs a look.

## authentication-bypass
attack: T1190
links: service-http, attack-jwt-forgery-and-algorithm-confusion, attack-idor-and-bola, attack-session-hijacking
source: PortSwigger, authentication flaws | https://portswigger.net/web-security/authentication
source: OWASP, authentication | https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
source: OWASP, what to log | https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html

The attacker gets to a page that needs a sign-in, without signing in. They have found a road round the door, not a key to it.

It is usually a small slip: one page that forgot to check, a step that can be skipped, or a header that the website believes. No password is guessed, so there are no failed sign-ins to warn you.

### Steps
who: me = Attacker | has no account | laptop
who: web = Website | checks at the front | globe
who: adm = Admin pages | behind the front | lock

me > web: Go to the front door
The admin page sends them to the sign-in form, as it should.
log: web | nginx access log
request = GET /admin/ HTTP/1.1
status = 302 ! Sent away. This is the right answer.

me > adm: Try the side doors
The check is on the page, but nobody added it to the address that the page itself calls.
log: web | nginx access log
request = GET /admin/api/users/export HTTP/1.1
status = 200 ! A full answer, to somebody who never signed in.
body_bytes_sent = 884120

me > web: Or claim to come from inside
Some systems trust a header that says where the visitor is. Anybody can write that header.
log: web | nginx access log
remote_addr = 203.0.113.18
http_x_forwarded_for = 127.0.0.1 ! "I am the server itself." You must choose to log this header.
status = 200

### Check
- List every admin address that gave a 200 to a visitor with no sign-in before it.
- Compare that with what your application's log says about the same visitor. No user name is the proof.
- Go through all of the application's addresses, not only the one that was found.

### Normal
Health checks and monitoring do open a few addresses without signing in. You know what they are, and they give away nothing.

### Stop
- Refuse everything by default, in one place, and list the few pages that are open to all.
- Do not trust headers about who or where a visitor is, unless your own proxy sets them and removes any that arrive.
- Add a test that visits every address without signing in, and expects to be refused.

### Find
Admin pages without a sign-in | Join the access log and the application log by time and address | Any | log | Give each request a number and write it in both, and this becomes easy.
Addresses you had forgotten | The list of routes your framework can print | Any | command | For example "rails routes" or "flask routes".

## idor-and-bola
attack: T1190
links: service-http, attack-mass-assignment, attack-graphql-abuse, attack-authentication-bypass
source: OWASP API Security, broken object level authorisation | https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
source: OWASP, preventing insecure direct object references | https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html

Your invoice is at /invoices/1041. You change the number to 1042, and see somebody else's. The website checked that you were signed in, but not that the invoice was yours.

It is the first entry on OWASP's list of API risks. It needs no tools and no skill, and with a small script one customer can collect the records of all the others.

### Steps
who: me = A real customer | signed in properly | user
who: api = Website's API | checks who, but not whose | globe

me > api: Show me my invoice
All is well.
log: api | nginx access log
remote_user = -
request = GET /api/invoices/1041 HTTP/1.1
status = 200

me > api: And the next one?
It belongs to another company. It is shown all the same.
log: api | nginx access log
request = GET /api/invoices/1042 HTTP/1.1
status = 200 ! It should be 403 or 404.

me > api: And all the rest
A script counts upwards, a few each second.
log: api | Your application's own log
user = customer-8812 ! One customer
action = read invoice
object = 1043, 1044, 1045 and so on ! reading thousands of invoices, in order.
owner = customer-2207, customer-0195 and others ! None of them belong to the reader. This is the field to add to your log.

### Check
- Count how many different records each customer opened. Most open a few, and one opened thousands.
- Work out whose records were seen, as you will probably have to tell them.
- Look for the same mistake in the addresses for changing and deleting, which are worse.

### Normal
Accountants and support staff open many people's records as part of their work. Their accounts have a role that says so.

### Stop
- In every request, check that this person may see this very record. Do it in the database question itself: "where id = 1042 and owner = me".
- Write a test with two customers, where each tries to open the other's things.
- Random record numbers slow this down. They do not replace the check.

### Find
Counting up | Sort the access log by visitor, then by record number | Any | log | A run of numbers, one after another, is a script.
Code with no check | Search for lookups by id alone, such as findById | Any | command | Then see if the owner is checked on the next line.

## mass-assignment
attack: T1190, T1098
links: attack-idor-and-bola, service-http
source: OWASP, mass assignment | https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
source: OWASP API Security, broken property level authorisation | https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/

A form lets you change your name and email address. You add one more field that was never on the form, such as "isAdmin": true. The website saves that as well.

Many frameworks copy whatever arrives into the database, to save the programmer time. One extra word can make an ordinary customer an administrator.

### Steps
who: me = A real customer | signed in | user
who: api = Website's API | copies every field | globe
who: db = Database | has more fields than the form | db

api > me: Here is your profile
The answer shows more than the page does. One field is called "isAdmin", and says false.
quiet: This is where the attacker learns the name. Send only the fields that the page needs.

me > api: Save my profile
They send their name, and one extra field.
log: api | nginx access log
request = PATCH /api/me HTTP/1.1
status = 200
then: It looks like every other change to a profile. The contents are not in this log.

api > db: Save it all
The code says "update this user with everything in the request".
log: db | PostgreSQL log
user_name = shopapp
message = statement: UPDATE users SET name = 'Sam', is_admin = true WHERE id = 8812 ! The profile page has no such box.
then: Only when log_statement is set to mod or all, which is a lot of writing.

me > api: Open the admin pages
They are now allowed.
log: api | nginx access log
request = GET /api/admin/customers HTTP/1.1
status = 200 ! Yesterday, this customer would have been given a 403.

### Check
- List every administrator, and ask when and how each one became so.
- Look through your data for other fields that a customer should not set: prices, credit, owner, verified.
- Read the code for each "save" address, and list what it accepts.

### Normal
Apps do send extra fields, often a whole copy of what they were given. The values are the same as before.

### Stop
- List the fields that may be changed, for each address, and ignore the rest.
- Keep rights and money out of the same object as names and addresses.
- Record every change to a person's rights, with who made it.

### Find
In the code | Search for update(req.body), Object.assign, params.permit! and ModelState | Any | command | Each one that copies a whole request needs a list of allowed fields.
Rights that changed | Your application's log, and the database | Any | store | Compare the list of administrators with last month's backup.

## graphql-abuse
attack: T1190
links: service-http, attack-idor-and-bola, attack-credential-stuffing
source: OWASP, GraphQL | https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html
source: PortSwigger, GraphQL | https://portswigger.net/web-security/graphql

GraphQL is a kind of API with one address, where the visitor writes a question saying just what they want. The attacker asks for things nobody expected, or asks a thousand questions in one go.

Your logs show one address and one status, whatever was asked. A limit of "ten tries a minute" is no use if one request can hold a thousand tries.

### Steps
who: me = Attacker | with a browser | laptop
who: api = GraphQL API | one address for everything | globe

me > api: "What can I ask you?"
A question called introspection returns every type and field, including those that no page uses.
log: api | Your application's own log
operation = IntrospectionQuery ! Developers' tools ask this. Visitors to your website do not.
address = 203.0.113.18

me > api: Ask for somebody else's order
The orders page checks who you are. The same data can also be reached through "product, then its orders, then their customers".
log: api | nginx access log
request = POST /graphql HTTP/1.1 ! It always looks like this.
status = 200 ! Also when the answer is an error.
body_bytes_sent = 991204 ! The size is the only thing here that tells you something.

me > api: Try 500 passwords at once
One request holds 500 sign-ins, each with a different name in front.
log: api | nginx access log
request = POST /graphql HTTP/1.1 ! One line in this log, for 500 guesses.
request_length = 61870 ! A sign-in is normally about 300 bytes.
then: Your application must count the sign-ins itself, as the web server counts requests.

### Check
- Log the name of each question, how deep it goes and how many parts it has. Without that, you are blind.
- Look for questions that your own website and apps never send.
- Check the rules on each type of data, not only on each page.

### Normal
Your own website asks the same few dozen questions, over and over. Make a list of them, and everything else stands out.

### Stop
- Check rights on every field and link, because there is always another way round.
- Limit how deep and how big a question may be, and how many can go in one request.
- Turn off introspection and helpful suggestions in public. Better still, accept only questions on your own list.

### Find
Can strangers ask what is there? | Send {"query":"{__schema{types{name}}}"} to /graphql | Any | command | Try it on your own API. A list means yes.
Common addresses | /graphql, /api/graphql, /graphiql, /v1/graphql | Any | path | The page called graphiql is a tool for developers, and should not be public.

## http-request-smuggling
attack: T1190
links: service-http, service-http-proxy, attack-session-hijacking, fundamentals-edge-origin
source: PortSwigger, request smuggling | https://portswigger.net/web-security/request-smuggling
source: nginx, what the access log can hold | https://nginx.org/en/docs/http/ngx_http_log_module.html

Requests to a big website first reach a front server, which passes them to one behind it along a shared line. If the two disagree about where a request ends, the attacker can leave half of one stuck in the line.

That half is joined to the front of the next person's request. The attacker can then steal somebody's session, or get past a check that only the front server makes.

### Steps
who: me = Attacker | writes the request by hand | laptop
who: fr = Front server | checks and passes on | shield
who: bk = Back server | does the work | server
who: you = Next visitor | unlucky | user

me > fr: One request with two lengths
It gives its length in two ways that do not agree. The front believes one, and the back believes the other.
log: fr | nginx access log
request = POST / HTTP/1.1
status = 200
then: Your front server sees one ordinary request.

fr > bk: Pass it on
The back server reads the first part, and thinks that the rest is the start of another request.
log: bk | nginx access log
request = GET /admin HTTP/1.1 ! The front server has no record of this one. It would have refused it.
status = 200

you > bk: Ask for the home page
The visitor's request is stuck on to the end of the attacker's.
log: bk | nginx access log
request = GPOST / HTTP/1.1 ! There is no such word. A stray G was left in the line from before.
status = 405 ! Someone who did nothing wrong gets an error.

### Check
- Compare the two servers' logs. A request that only the back one saw is the proof.
- Look for strange words in place of GET and POST, and for errors that people cannot make happen again.
- Assume that sessions used at the time are known, and end them.

### Normal
Broken apps and old devices send badly made requests now and then. They do not come in pairs, and they do not reach admin pages.

### Stop
- Use HTTP/2 all the way from the front to the back, where the length can be given in only one way.
- Set the front server to refuse any request with two lengths.
- Keep both servers up to date, and from the same maker if you can.

### Find
Words that do not exist | awk -F'"' '{print $2}' access.log, then count the first word | Linux | command | Anything other than GET, POST and their family is worth a look.
Numbers that do not match | Requests in the front log against the back log, for each minute | Any | log | They should be close to equal, apart from what the front serves by itself.

## jwt-forgery-and-algorithm-confusion
attack: T1606.001, T1550.001
tools: *JWT, jwt_tool, hashcat
links: service-oauth-2-and-openid-connect, attack-application-token-theft, attack-authentication-bypass, artefact-saml-oidc-signing-keys-and-federation-certificates
source: RFC 8725, using JWTs safely | https://www.rfc-editor.org/rfc/rfc8725.html
source: PortSwigger, JWT attacks | https://portswigger.net/web-security/jwt
source: OWASP, JWT | https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html

After you sign in, many websites give you a token that says who you are, signed so that it cannot be changed. The attacker writes a token of their own, and finds a way to have the signature accepted.

They can be anyone they like, administrators included. They never sign in, so there is no sign-in to find.

### Steps
who: me = Attacker | has an ordinary account | laptop
who: api = Website's API | checks signatures | lock

api > me: Here is your token
It has three parts: how it is signed, what it says, and the signature. Anybody can read the first two.
quiet: Reading your own token is nothing unusual.

me > me: Change "customer" to "admin"
Then they deal with the signature. They may say it has none, guess a weak secret, or sign it with the website's public key and call that a password.
quiet: All of this is done on the attacker's computer.

me > api: Show me the customers
The website asks the token itself how it should be checked, and believes the answer.
log: api | Your application's own log
user = admin ! This administrator did not sign in today.
token alg = HS256 ! Your tokens are all signed with RS256. A change of method is the clearest sign there is.
address = 203.0.113.18
then: Log the method (alg), the key's name (kid) and the token's own number (jti). Never log the whole token.

### Check
- Look for tokens with a different alg or kid from the ones you give out.
- Match each token to a sign-in. One with no sign-in was not made by you.
- If a secret was guessed, change it at once. Every token ever signed with it stops working, which is what you want.

### Normal
Expired tokens and wrong signatures turn up all day, from old tabs and after you change keys. They are refused, and that is the difference.

### Stop
- Tell your code which signing method to accept, and never read it from the token.
- Use a long, random secret, or better, a pair of keys.
- Check who made the token, who it is for and when it ends. Keep them short-lived.

### Find
What does a token say? | cut -d. -f2 and base64 -d | Linux | command | Do this on your own computer. Do not paste real tokens into a website.
In the code | Search for decode without verify, "none", and algorithms taken from the token | Any | command | A decode that does not verify is safe only for tokens you have already checked.

## session-fixation
attack: T1539
links: artefact-browser-cookies-and-session-stores, attack-session-hijacking, attack-cross-site-request-forgery
source: OWASP, session fixation | https://owasp.org/www-community/attacks/Session_fixation
source: OWASP, managing sessions | https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

A website gives every visitor a session number, even before they sign in. The attacker gets one, and tricks you into signing in with it. Now you both hold the same number.

Session theft takes your number after you sign in. Here the attacker picks it beforehand, so there is nothing to steal.

### Steps
who: me = Attacker | gets a number first | laptop
who: web = Website | keeps the number | globe
who: you = r.lopez | clicks a link | user

me > web: Open the home page
The website hands out session number 7f3a.
log: web | Your application's own log
session = 7f3a (first letters of a hash) ! Remember this one.
address = 203.0.113.18
user = -

me > you: Click this link
The address has the number in it, or a flaw in the website plants it as a cookie.
log: web | nginx access log
request = GET /login;jsessionid=7f3a9c HTTP/1.1 ! A session number in a web address. It should only ever be in a cookie.
remote_addr = 10.0.4.52

you > web: Sign in
The website notes that session 7f3a is now r.lopez, and does not change the number. That is the mistake.
log: web | Your application's own log
session = 7f3a ! The same number, before and after signing in.
address = 10.0.4.52
user = r.lopez

me > web: Reload the page
The attacker's old number now opens r.lopez's account.
log: web | Your application's own log
session = 7f3a
address = 203.0.113.18 ! Two addresses are using one session.
user = r.lopez

### Check
- Sign in to your own website and compare the cookie before and after. If it is the same, you have this flaw.
- Look for sessions used from two addresses, where the first one came before the sign-in.
- End those sessions, and look at what was done with them.

### Normal
A phone that moves from Wi-Fi to mobile data uses one session from two addresses. The browser stays the same, and so does the country.

### Stop
- Give out a new number at the moment of signing in, and throw the old one away. It is usually one line of code.
- Refuse session numbers that you did not make, and any that arrive in a web address.
- Do the same whenever somebody's rights change.

### Find
Session numbers in addresses | grep -iE "jsessionid=|phpsessid=|[?&;]sid=" access.log | Linux | command | There should be none.
The setting in PHP | session.use_strict_mode and session.use_only_cookies in php.ini | Linux | path | Both should be 1. Then call session_regenerate_id(true) at sign-in.

## api-key-exposure-and-abuse
attack: T1552.001, T1528
tools: *TruffleHog, Gitleaks
links: artefact-source-repositories-containing-secrets, artefact-environment-files-and-application-configuration-secrets, attack-cloud-access-key-theft, attack-ci-cd-secret-leakage
source: GitHub, secret scanning | https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
source: OWASP, managing secrets | https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
source: MITRE ATT&CK, Credentials In Files | https://attack.mitre.org/techniques/T1552/001/

An API key is a long password that one program uses to talk to another. People leave them in public code, in apps and in web pages. Whoever finds one can use it as if they were you.

There is no second factor on a key, and most never expire. The bill for messages sent, maps drawn or questions asked comes to you.

### Steps
who: dev = Programmer | in a hurry | user
who: pub = Public code | anyone may read it | globe
who: me = Attacker | reads all new code | laptop
who: api = Paid service | charges by use | cloud

dev > pub: Save the code, key and all
Taking it out again a minute later does not help. The old version is still there for anyone to see.
log: pub | GitHub audit log, secret_scanning_alert.create | on GitHub
then: GitHub looks for known kinds of key by itself, and tells you or the company that made the key.

me > pub: Read everything that is new
Programs watch for fresh code around the clock, and test each key they find within minutes.
quiet: Reading public code is not recorded anywhere you can see.

me > api: Use it
The service sees the right key and does as it is asked.
log: api | The service's own usage log | at the service
key = the last four characters
address = 198.51.100.91 ! Your program runs in one place. This is not it.
requests = 48,200 in an hour ! You usually make about 300.

### Check
- Cancel the key first, and then investigate. Cleaning up the code does not make it safe again.
- Read the service's log from the minute the key was published, for addresses that are not yours.
- Look for the same key elsewhere: old branches, chat, tickets and build logs.

### Normal
Some keys are meant to be public, such as those for maps in a web page. They should be limited to your own website's address.

### Stop
- Keep keys in a secrets manager or in your build system's settings, not in the code.
- Turn on push protection, which stops a key before it is published.
- Limit each key to the addresses and actions it needs, and set a spending limit.

### Find
Keys in all of your history | gitleaks detect --source . | Any | command | Looks through old versions too, which is where most of them are.
Keys in web pages and apps | Search the built files for "key", "token" and "secret" | Any | command | Anything you send to a browser is public.
Settings files | .env, config.json, appsettings.json | Any | path | See whether your web server will hand them out: try /.env.
