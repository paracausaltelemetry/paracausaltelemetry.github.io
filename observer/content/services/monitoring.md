# Monitoring

reviewed: 2026-12-24

## snmp
ports: 161, 162
also: Simple Network Management Protocol, community string, SNMPv3, MIB, snmpwalk
attack: T1602.001, T1602.002, T1046, T1498.002
events: ref-network-telemetry-zeek
links: attack-snmp-abuse, artefact-network-device-configuration-backups, service-prometheus
source: RFC 3411, how SNMP is built | https://www.rfc-editor.org/rfc/rfc3411
source: RFC 3414, the protected version | https://www.rfc-editor.org/rfc/rfc3414
source: CISA, reducing the risk of SNMP | https://www.cisa.gov/news-events/alerts/2017/06/05/reducing-risk-snmp-abuse
source: Zeek, the SNMP log | https://docs.zeek.org/en/master/scripts/base/protocols/snmp/main.zeek.html

SNMP lets one system keep an eye on hundreds of devices. It asks each switch, printer and power supply how it is, and draws the graphs.

The older versions have one shared word for a password, sent in the clear and often left as "public". It opens a full description of your network, and a second word may let somebody change it.

### Steps
who: m = Monitoring server | asks | app
who: d = Switch | answers on 161 | switch

m > d: "How busy is port 12?"
Every fact in the device has a long number, made of dots.
log: d | Zeek snmp.log | on your network
id.orig_h = 10.0.0.8 ~ 10.0.4.12 ! Not your monitoring server.
version = 3 ~ 2c ! No encryption, and no real password.
get_requests = 24 ~ 1

d > m: "This busy"
The answer is a number, or a few words.
log: d | Zeek snmp.log | on your network
get_responses = 24
get_bulk_requests = 0 ~ 412 ! Somebody is reading out everything the device knows. This is called a walk.

m > d: "Change this setting"
Few people use this half of SNMP, and most have forgotten that it is there.
log: d | Zeek snmp.log | on your network
set_requests = 0 ~ 6 ! Something was changed. One known trick makes a router send its settings to a stranger.

d > m: "Port 12 has just failed"
When something happens, the device does not wait to be asked. It sends a trap, on port 162.
quiet: Your monitoring server keeps these. ~ Silence is worth an alarm as well. A device that stops sending may have been told to.

### Check
- Try "public" and "private" on a sample of devices, from an ordinary desk.
- List every address that asks questions. One or two are yours.
- Look for any write at all in the last three months.

### Normal
The same questions to every device, every one to five minutes, from one server.

### Stop
- Use version 3, with both a password and encryption.
- On devices that cannot, allow one address, make it read-only, and choose a word nobody would guess.
- Turn off writing, unless a tool really needs it.

### Find
On a Cisco device | show running-config, then find "snmp-server" | Network | command | RO may read, and RW may write.
On Linux | /etc/snmp/snmpd.conf | Linux | path | Look for rocommunity and rwcommunity.
Try it yourself | snmpwalk -v2c -c public 10.0.0.21 system | Linux | command | Only on devices that are yours.

## syslog
ports: 514, 6514
also: rsyslog, syslog-ng, log collector, facility, severity
attack: T1685.006, T1040
events: ref-linux-journalctl-and-linux-logging, ref-network-telemetry-zeek
links: attack-log-clearing-and-defence-impairment, service-ntp, service-elasticsearch
source: RFC 5424, the shape of a message | https://www.rfc-editor.org/rfc/rfc5424
source: RFC 5426, syslog over UDP | https://www.rfc-editor.org/rfc/rfc5426
source: RFC 5425, syslog over TLS | https://www.rfc-editor.org/rfc/rfc5425
source: Zeek, the syslog log | https://docs.zeek.org/en/master/scripts/base/protocols/syslog/main.zeek.html

Syslog carries short lines of news, such as "user signed in" or "fan has failed", from every device to one place where they are kept.

That place is your memory of what happened. An intruder who becomes root can wipe the log on one machine, but not the copy that has already gone. In its plain form, though, anybody can send false lines.

### Steps
who: d = Firewall | something happened | firewall
who: c = Log server | keeps everything | db
who: you = You | search it later | user

d > c: "Admin signed in from 10.0.9.5"
One packet, sent and forgotten. If it is lost, nobody notices.
log: c | Zeek syslog.log | on your network
id.orig_h = 10.0.0.1 ~ 10.0.4.12 ! The line says that it comes from the firewall. The address says otherwise.
facility = AUTHPRIV
severity = NOTICE
message = admin signed in from 10.0.9.5

c > c: Write it down
The server adds the time it arrived, and puts it in a file or a database.
quiet: Nothing says that a line did not come. ~ This is the attack to watch for: one device goes silent. Set an alarm for any that has sent nothing for an hour.

you > c: "Show me sign-ins on Tuesday"
Good clocks matter here, as you will be putting lines from many machines in order.
quiet: Some log servers record who searched. ~ If the search stops at a certain minute on one machine, start there.

### Check
- List the devices that sent nothing yesterday. Each needs a reason.
- Compare the time in each line with the time it arrived, to find clocks that are wrong.
- Try to delete a line on the log server with an ordinary administrator's account.

### Normal
A steady roar. Firewalls make most of it, and each device has a rhythm of its own.

### Stop
- Send over TLS, on port 6514, so that lines cannot be read, forged or lost without notice.
- Keep the log server apart, with its own accounts, and let nobody change what is stored.
- Accept lines only from addresses you know.

### Find
Where a Linux computer sends its lines | /etc/rsyslog.conf and /etc/rsyslog.d/ | Linux | path | One @ means UDP, and two mean TCP.
What it keeps itself | /var/log/syslog or /var/log/messages | Linux | path | Newer systems keep it in the journal, so use journalctl.
Send a test line | logger -p auth.notice "test from me" | Linux | command | Then look for it on the server.

## prometheus
ports: 9090
also: metrics, exporter, node_exporter, Grafana, PromQL
attack: T1046, T1552, T1213
events: ref-linux-journalctl-and-linux-logging
links: attack-port-scanning-and-service-discovery, service-snmp, service-kubernetes-api
source: Prometheus, its security model | https://prometheus.io/docs/operating/security/
source: Prometheus, the requests it answers | https://prometheus.io/docs/prometheus/latest/querying/api/
source: Prometheus, logging the questions | https://prometheus.io/docs/guides/query-log/

Prometheus visits every server a few times a minute and collects numbers: memory, errors, orders per second. Graphs and alarms are made from them.

Its makers say plainly that anybody who can reach it is assumed to be allowed to see everything. That is a list of all your servers, with names, addresses and versions.

### Steps
who: p = Prometheus | collects | radar
who: t = Your servers | each has a page of numbers | server
who: you = You | look at graphs | laptop

p > t: "GET /metrics"
Every server has a small web page, made of nothing but numbers.
log: t | Zeek http.log | on your network
id.orig_h = 10.0.8.20 ~ 10.0.4.12 ! Not Prometheus. Anybody may read these pages, unless you stop them.
uri = /metrics
user_agent = Prometheus/3.1.0 ~ curl/8.5.0

p > p: Store them, and check the alarms
Numbers are kept for fifteen days, unless you say otherwise.
quiet: There is no record of ordinary work. ~ With one option switched on, a single request can delete numbers, and an alarm with them.

you > p: "Errors in the last hour?"
Questions arrive over the web. Who asked is not known, as there is no sign-in at first.
log: p | Prometheus query log | on the Prometheus server
params.query = rate(http_errors_total[1h]) ~ {__name__=~".+"} ! "Everything you have."
httpRequest.clientIP = 10.0.4.30 ~ 198.51.100.21
then: This log is off until you set query_log_file.

### Check
- From outside, and from a desk, open /targets and /config.
- Read /config as a stranger would. Passwords are hidden there, but addresses are not.
- Look for --web.enable-admin-api in the command that starts it.

### Normal
A visit to each server every fifteen seconds to a minute, always from the same address.

### Stop
- Turn on its password and TLS settings, or put a proxy that asks for a sign-in in front of it.
- Let only the Prometheus server reach the pages of numbers.
- Leave the admin requests switched off.

### Find
Settings | /etc/prometheus/prometheus.yml | Linux | path | Lists everything it visits.
The numbers | /var/lib/prometheus/ | Linux | path | Set by --storage.tsdb.path.
What it visits | http://127.0.0.1:9090/api/v1/targets | Any | path | The same list as the web page, for programs.
