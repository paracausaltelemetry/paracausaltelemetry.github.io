# Voice

reviewed: 2026-12-24

## sip
ports: 5060, 5061
also: VoIP, PBX, Asterisk, FreePBX, SIPVicious, toll fraud
attack: T1110, T1496, T1190
events: ref-network-telemetry-zeek
links: attack-sip-registration-abuse-and-toll-fraud, service-rtp-rtcp, attack-rtp-media-interception-and-injection
source: RFC 3261, SIP | https://www.rfc-editor.org/rfc/rfc3261
source: Zeek, the SIP log | https://docs.zeek.org/en/master/scripts/base/protocols/sip/main.zeek.html
source: Asterisk, its logs | https://docs.asterisk.org/Configuration/Core-Configuration/Logging-Configuration/
source: Asterisk, call records | https://docs.asterisk.org/Configuration/Reporting/Call-Detail-Records-CDR/CDR-Specification/

SIP sets up phone calls over the internet. Your desk phone uses it to say where it is, whom it wants to call, and when it has hung up. The voice itself travels separately.

An extension is a small number, often with an easy password. Thieves who guess one ring expensive numbers that pay them for each minute, and the bill comes to you.

### Steps
who: a = Desk phone | extension 201 | phone
who: p = Phone system | knows everybody | server
who: b = The person called | extension 300 | phone

a > p: "I am 201, and I am here"
The phone repeats this every hour or so. The system answers with a riddle that needs the password.
log: p | Zeek sip.log | on your network
method = REGISTER
id.orig_h = 10.0.5.21 ~ 203.0.113.9 ! From the internet. Do you have phones there?
user_agent = Yealink SIP-T46U ~ friendly-scanner ! The name that a well-known guessing tool gives itself.
status_code = 200 ~ 401 ! One of these for each sign-in is normal, as the riddle comes back this way. Thousands are not.

a > p: "I want to talk to 300"
The request also says where the phone would like to receive the sound.
log: p | Zeek sip.log | on your network
method = INVITE
request_to = <sip:300@pbx.corp.example> ~ <sip:00882135550177@pbx.corp.example> ! A far-away number that nobody here rings.

p > b: "A call for you"
It rings, somebody picks up, and the two phones send sound to each other.
quiet: Zeek adds a line for each reply, with 180 for ringing and 200 for answered. ~ On the call record, look for many calls at once from one extension. A person can make one.

b > p: "Goodbye"
The system writes the call down, with its length.
log: p | Asterisk call record | on the phone system
src = 201
dst = 300 ~ 00882135550177
billsec = 184 ~ 3541 ! An hour, at two in the morning.

### Check
- Read the call records of last weekend. Thieves like Saturday night.
- Count the extensions that were tried from each address.
- See what the most expensive call was last month, and who made it.

### Normal
Phones that check in at an even pace, and calls in office hours to the same few countries.

### Stop
- Let phones connect from your own networks or a VPN, and hide the system from everybody else.
- Give each extension a long random password, and never the number itself.
- Block countries you never call, and ask your phone company for a daily limit.

### Find
Who is signed in | asterisk -rx "pjsip show contacts" | Linux | command | For Asterisk and FreePBX.
Failed attempts | /var/log/asterisk/security | Linux | path | Only if it is turned on in logger.conf.
Calls | /var/log/asterisk/cdr-csv/Master.csv | Linux | path | FreePBX keeps them in a database instead.

## rtp-rtcp
also: SRTP, voice traffic, media stream, jitter, VoIP audio
attack: T1040, T1123, T1557
events: ref-network-telemetry-packet-capture-and-wireshark
links: attack-rtp-media-interception-and-injection, service-sip
source: RFC 3550, RTP | https://www.rfc-editor.org/rfc/rfc3550
source: RFC 3711, the protected version | https://www.rfc-editor.org/rfc/rfc3711
source: Zeek, the connection log | https://docs.zeek.org/en/master/scripts/base/protocols/conn/main.zeek.html

RTP carries the sound of a phone call, and the picture of a video call, as a stream of small packets. RTCP travels beside it and reports how well they are arriving.

There is no fixed port. The two sides pick one for each call, from a wide range. Unless they use the protected version, SRTP, anybody on the way can record the call and play it back.

### Steps
who: a = One phone | speaks | phone
who: b = The other phone | listens | phone

a > b: "Send it to me on port 16422"
The ports are agreed inside the SIP messages, before anybody speaks.
quiet: Look in the SIP messages for the line that begins with m=audio. ~ If it says RTP/AVP, the sound will not be encrypted. RTP/SAVP means that it will.

a > b: Fifty packets a second
Each holds a fiftieth of a second of sound, with a number so that none is lost or played twice.
log: b | Zeek conn.log | on your network
proto = udp
id.resp_p = 16422
id.resp_h = 10.0.5.30 ~ 10.0.4.66 ! Neither of the two phones. The sound is going through somebody else.
duration = 184.3

b > a: "One in a hundred went missing"
RTCP sends this short report every few seconds.
quiet: Phone systems show it as call quality. ~ A sudden drop in quality on many calls can mean that the sound is taking a longer road than it used to.

### Check
- Take a capture of a test call, and see whether Wireshark can play it. If it can, so can others.
- Make sure that both ends of each stream are phones, or your phone system.
- Look for changes in hardware addresses on the phone network at the time of the call.

### Normal
Two even streams for each call, of the same size in both directions, that stop when the call does.

### Stop
- Turn on SRTP, together with SIP over TLS, as the keys are sent inside SIP.
- Keep phones on a network of their own.

### Find
In a capture | Telephony, RTP, RTP Streams | Any | setting | A menu in Wireshark.
The range of ports | /etc/asterisk/rtp.conf | Linux | path | rtpstart and rtpend. Your firewall rule should match.
