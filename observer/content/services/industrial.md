# Factories and buildings

reviewed: 2026-12-24

## modbus-tcp
ports: 502
also: Modbus, PLC, registers, coils, SCADA
attack: T1692.001, T0836, T0801, T0846
events: ref-network-telemetry-zeek
links: attack-unauthorised-control-commands-and-safety-system-manipulation, service-siemens-s7comm, service-ethernet-ip, service-dnp3
source: Modbus, its specifications | https://www.modbus.org/modbus-specifications
source: CISA, attacks on controllers in 2026 | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a
source: Zeek, the Modbus log | https://docs.zeek.org/en/master/scripts/base/protocols/modbus/main.zeek.html
source: CISA, more detail for Zeek | https://github.com/cisagov/icsnpp-modbus

Modbus reads and sets numbers inside a machine: how hot, how fast, open or shut. Pumps, heaters and generators have spoken it since 1979.

Each number has an address, and that is all there is. No name, no password, no "are you sure?" Anybody who can reach the machine can set a number, and the machine obeys.

### Steps
who: scr = Operator's screen | asks every second | laptop
who: plc = Controller | runs the pump | gear
who: p = Pump | the real thing | sensor

scr > plc: "What is in register 40?"
The screen asks for the same numbers again and again, to keep itself up to date.
log: plc | Zeek modbus.log | on the plant network
id.orig_h = 10.10.1.5 ~ 10.10.1.77 ! Not the screen, and not the engineer's computer.
func = READ_HOLDING_REGISTERS
unit = 1

plc > scr: "55"
A bare number. The screen knows that it means 55 per cent.
quiet: The answer is in the same record. ~ A false answer looks just like a true one. Compare the screen with a gauge on the wall.

scr > plc: "Set register 40 to 60"
An operator moved a slider.
log: plc | Zeek modbus_detailed.log | on the plant network
func = WRITE_SINGLE_REGISTER ~ WRITE_MULTIPLE_REGISTERS ! Many numbers changed at once. Operators change one.
address = 40
request_values = 60 ~ 100 ! Is that a safe speed for this pump? Only the plant can tell you.

plc > p: Run faster
What happens now is physics.
quiet: No computer keeps a record of this step. ~ The first alarm may be a noise, a smell or a call from a customer.

### Check
- List every address that has ever sent a write. It should be a short list, and you should know each one.
- Ask an operator whether the settings on the screen are the ones they chose.
- Check from outside that port 502 is shut, and do not forget modems in remote cabinets.

### Normal
The same questions, from the same screens, at the same pace, for years. That makes anything new easy to see.

### Stop
- Put a firewall in front of the controllers, and name the few computers that may speak to them.
- Where the firewall understands Modbus, allow reads from most and writes from few.
- Reach the plant from outside through a VPN and a guarded server, never directly.

### Find
In a capture | modbus.func_code == 6 or modbus.func_code == 16 | Any | query | Writes to registers, in Wireshark. 5 and 15 are writes to switches.
The history | The plant's historian | Any | setting | A database of past values. Look for steps that no operator made.

## dnp3
ports: 20000
also: SCADA, outstation, RTU, IEEE 1815
attack: T1692.001, T1692.002, T0816, T0814
events: ref-network-telemetry-zeek
links: service-iec-60870-5-104, attack-unauthorised-control-commands-and-safety-system-manipulation, service-modbus-tcp
source: DNP Users Group, how DNP3 works | https://www.dnp.org/About/Overview-of-DNP3-Protocol
source: Zeek, the DNP3 log | https://docs.zeek.org/en/master/scripts/base/protocols/dnp3/main.zeek.html
source: Zeek, the names of its functions | https://github.com/zeek/zeek/blob/master/scripts/base/protocols/dnp3/consts.zeek
source: MITRE ATT&CK, false commands | https://attack.mitre.org/techniques/T1692/001/

DNP3 connects a control room with small stations far away: electricity substations, water pumps, gas valves. It is common in North America and Australia.

It was made for slow radio links, where the danger was noise and not people. The ordinary version trusts whoever is on the line, so a forged order to open a breaker is as good as a real one.

### Steps
who: m = Control room | the master | tower
who: o = Substation | the outstation | gear

m > o: "Anything new?"
The control room calls each station in turn, day and night.
log: o | Zeek dnp3.log | on the control network
id.orig_h = 10.20.0.5 ~ 10.20.0.88 ! A second master. There should be one, or one and its spare.
fc_request = READ

o > m: "Breaker 3 is closed, 11.2 kV"
A set of flags comes with each answer, and says how the station is feeling.
log: o | Zeek dnp3.log | on the control network
fc_reply = RESPONSE
iin = 0 ~ 128 ! The station says that it has just restarted. Did anybody plan that?

m > o: "Get ready to open breaker 3"
Orders come in two halves: choose it, then do it. That guards against mistakes.
log: o | Zeek dnp3.log | on the control network
fc_request = SELECT ~ DIRECT_OPERATE ! Straight to the action, without the first half. Some control rooms do use it, so find out whether yours does.

m > o: "Now open it"
The breaker moves.
log: o | Zeek dnp3.log | on the control network
fc_request = OPERATE ~ COLD_RESTART ! The station is told to start again. It is blind until it is back.

### Check
- Look for OPERATE, DIRECT_OPERATE and any restart, and match them with the control room's own log.
- Look for a station that receives orders from an address it has never heard from.
- See whether port 20000 can be reached from your office network.

### Normal
A question to each station every few seconds or minutes, and rarely an order. Storms bring many events at once.

### Stop
- Allow each station to be reached from the control room's addresses, and from nowhere else.
- Put the link inside a VPN, radio and phone links too.
- Ask for Secure Authentication when you buy new equipment.

### Find
In a capture | dnp3.al.func | Any | query | The function code, in Wireshark. 3 to 6 are orders, and 13 is a cold restart.
On the station | Its own event list | Any | log | Read it with the maker's software. It often shows who gave each order.

## iec-60870-5-104
ports: 2404
also: IEC 104, IEC-104, telecontrol, Industroyer
attack: T1692.001, T0831, T0846
events: ref-network-telemetry-zeek
links: service-dnp3, attack-unauthorised-control-commands-and-safety-system-manipulation, attack-wiper-and-destructive-malware
source: ESET, Industroyer2 | https://www.welivesecurity.com/2022/04/12/industroyer2-industroyer-reloaded/
source: Shadowserver, industrial systems on the internet | https://www.shadowserver.org/what-we-do/network-reporting/accessible-ics-report/
source: MITRE ATT&CK, false commands | https://attack.mitre.org/techniques/T1692/001/

IEC 104 does for Europe and much of Asia what DNP3 does elsewhere: it lets a power company's control room see and switch its substations.

It is also the protocol that attackers have used to switch a power supply off. The malware called Industroyer2 spoke nothing else, and carried a list of the breakers it wanted.

### Steps
who: m = Control room | sees the grid | tower
who: s = Substation | opens and shuts | gear

m > s: "Start sending"
One long connection for each substation, opened by the control room.
log: s | Zeek conn.log | on the control network
id.orig_h = 10.20.0.5 ~ 10.20.0.88 ! This is a workstation, not the control system.
id.resp_p = 2404
duration = 604790.1 ~ 41.6 ! Real links last for weeks. This one said its piece and left.

s > m: "Everything, as it is now"
A full report at the start, then only what changes.
quiet: Zeek does not read these messages without an extra part. ~ A program that asks for a full report from many substations in a row is drawing a map.

m > s: "Open breaker 1201"
Each switch has a number of its own. Choose first, then act.
quiet: The control room's own log shows which operator did it. ~ The breaker moved, and the control room's log has no order for it. That difference is the alarm.

### Check
- Match each switch that moved with an order in the control room's log.
- List who connects to port 2404. One or two addresses for each substation is right.
- Look for one address that visits several substations within minutes.

### Normal
Very steady. The same pairs of addresses, for years, with a small message every few seconds.

### Stop
- Allow only the control room's addresses, at every substation.
- Use the protected version, or a VPN, on links that leave your buildings.
- Keep the workstations that can reach the control network away from email and the web.

### Find
In a capture | iec60870_asdu.typeid | Any | query | The kind of message, in Wireshark. 45 to 51 are orders, and 100 asks for a full report.
On the substation | The gateway's own event list | Any | log | Most keep the last few thousand events.

## siemens-s7comm
ports: 102
also: S7, SIMATIC, STEP 7, TIA Portal, S7-300, S7-1200, S7-1500, ISO-TSAP
attack: T0843, T0845, T0858, T0889
events: ref-network-telemetry-zeek
links: attack-plc-logic-modification, attack-engineering-workstation-compromise, artefact-plc-programs-and-logic-backups, service-profinet
source: CISA, S7comm for Zeek | https://github.com/cisagov/icsnpp-s7comm
source: Nmap, what a controller tells a stranger | https://nmap.org/nsedoc/scripts/s7-info.html
source: CISA, attacks on controllers in 2026 | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a
source: MITRE ATT&CK, loading a program | https://attack.mitre.org/techniques/T0843/

This is how Siemens software talks to Siemens controllers: to read a value, load a new program, or tell the controller to stop.

Older models obey anybody who can reach them. The worm called Stuxnet changed programs in controllers of this family, while the operators' screens went on showing that all was well.

### Steps
who: e = Engineer's computer | has the project | laptop
who: plc = Controller | runs the line | gear

e > plc: "Let us talk"
A short handshake, with no sign-in on older models.
log: plc | Zeek s7comm.log | on the plant network
id.orig_h = 10.10.1.5 ~ 10.10.1.77 ! Neither the engineer's computer nor a screen.
function_name = Setup Communication

e > plc: "What are you?"
The controller gives its model, serial number and version.
log: plc | Zeek s7comm_read_szl.log | on the plant network
method = Request
szl_id_name = Module identification

e > plc: "What is the speed?"
Nearly all of the traffic is this: reading and setting values.
log: plc | Zeek s7comm.log | on the plant network
rosctr_name = Job-Request
function_name = Read Variable ~ PLC Stop ! The controller has been told to stop, and the line with it.

e > plc: "Here is a new program"
It goes over in blocks, and starts to run straight away.
log: plc | Zeek s7comm_upload_download.log | on the plant network
function_code = Request Download
block_type = Data Block ~ Organization Block ! That is the main program, and not a table of values. Who planned a change today?
block_number = 00012 ~ 00001

### Check
- Search for "Request Download" and "PLC Stop", and find a work order for each.
- Compare the program in the controller with the copy you keep offline.
- Turn the key, or the switch on the front, to RUN, and see who complains.

### Normal
Screens that read the same values all day. Downloads come only with planned work, from one computer.

### Stop
- Set the protection level and a password in the project, and on newer models turn on secure communication.
- Allow only the engineer's computer and the screens to reach port 102.
- Keep a copy of every program where the plant network cannot touch it.

### Find
In the controller | The diagnostic buffer, in TIA Portal | Any | log | Shows stops, starts and downloads. Old lines are pushed out by new ones.
In a capture | s7comm | Any | query | In Wireshark. Newer models speak s7comm-plus.
The project | Files ending in .ap and a version number, or a folder with an .s7p file | Windows | file | On the engineer's computer. Look at the dates.

## ethernet-ip
ports: 2222, 44818
also: EtherNet/IP, CIP, Rockwell, Allen-Bradley, Studio 5000, ControlLogix
attack: T0843, T0858, T0888, T0836
events: ref-network-telemetry-zeek
links: attack-plc-logic-modification, service-modbus-tcp, service-siemens-s7comm, artefact-ot-engineering-workstation-project-archives
source: ODVA, EtherNet/IP | https://www.odva.org/technology-standards/key-technologies/ethernet-ip/
source: ODVA, CIP Security | https://www.odva.org/technology-standards/distinct-cip-services/cip-security/
source: CISA, attacks on controllers in 2026 | https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-097a
source: CISA, EtherNet/IP for Zeek | https://github.com/cisagov/icsnpp-enip

EtherNet/IP links Rockwell and Allen-Bradley controllers with their drives, screens and software. The "IP" stands for Industrial Protocol, not for an internet address.

In 2026, attackers used the maker's own software over these ports to change programs at American water and energy sites. They needed no malware, only a controller that could be reached.

### Steps
who: e = Engineer's computer | runs Studio 5000 | laptop
who: plc = Controller | runs the plant | gear
who: d = Drive | turns the motor | sensor

e > plc: "Who is out there?"
Any device answers with its maker, model and serial number.
log: plc | Zeek cip_identity.log | on the plant network
id.orig_h = 10.10.1.5 ~ 198.51.100.61 ! From the internet. This controller can be found by anybody.
vendor_name = Rockwell Automation/Allen-Bradley
product_name = 1769-L33ER/A LOGIX5333ER

e > plc: "Register me, please"
A session number is handed out. It is not a password.
log: plc | Zeek enip.log | on the plant network
enip_command = Register Session
session_handle = 0x0012A4F0

e > plc: Read, set, load
Each request names a service, and the thing it is meant for.
log: plc | Zeek cip.log | on the plant network
cip_service = Get Attributes All ~ Stop ! An order that halts it.
cip_status = Success

plc > d: "35 hertz", again and again
Live values travel over UDP 2222, many times a second.
quiet: Too fast to log one by one. Zeek can count them in cip_io.log. ~ Values from a second sender on this port can upset the motor. Look for an address that is not the controller.

### Check
- Search all of your public addresses for port 44818, starting with mobile modems.
- Look at the key switch on the front of each controller. It should point to RUN.
- Compare the program, its add-on instructions too, with your offline copy.

### Normal
Constant, even traffic between controllers and drives. The engineering software appears only on working days.

### Stop
- Take controllers off the internet.
- Leave the key in RUN, which refuses new programs.
- Use CIP Security where your equipment has it, to prove who is speaking.

### Find
In the controller | The controller log, in Studio 5000 | Any | log | Counts changes, and says when the last one was made.
The project | Files ending in .ACD | Windows | file | On the engineer's computer.
In a capture | enip or cip | Any | query | In Wireshark.

## opc-ua
ports: 4840
also: OPC Unified Architecture, OPC UA Binary, Industry 4.0
attack: T0861, T0801, T1692.001, T0859
events: ref-network-telemetry-zeek
links: service-modbus-tcp, attack-unauthorised-control-commands-and-safety-system-manipulation, attack-engineering-workstation-compromise
source: OPC Foundation, the security model | https://reference.opcfoundation.org/Core/Part2/v105/docs/
source: CISA, OPC UA for Zeek | https://github.com/cisagov/icsnpp-opcua-binary
source: Unit 42, a group that added OPC UA | https://unit42.paloaltonetworks.com/cyberav3ngers-ics-attacks/

OPC UA is a common language for machines. A press from one maker and an oven from another can offer their values in the same way, with names that people understand.

It can prove who is asking, and encrypt the answer. But the switch that does so has a position called None, and many servers were left there after a long day of trying to make things work.

### Steps
who: c = Reporting system | collects values | app
who: s = OPC UA server | beside the machine | gear

c > s: "Which doors do you have?"
The server lists its ways in, and how well each is protected.
log: s | Zeek opcua_binary_get_endpoints_description.log | on the plant network
endpoint_uri = opc.tcp://oven1.plant.example:4840
security_policy_uri = http://opcfoundation.org/UA/SecurityPolicy#Basic256Sha256 ~ http://opcfoundation.org/UA/SecurityPolicy#None ! No signature and no encryption.

c > s: "I am reporting"
With a name and password, a certificate, or as a guest.
log: s | Zeek opcua_binary_activate_session.log | on the plant network
id.orig_h = 10.10.2.8 ~ 10.10.1.77
ext_obj_user_name = reporting ~ (empty) ! A guest was let in. Is that meant to be possible?

c > s: "Oven temperature, please"
Values sit in a tree, like files in folders.
log: s | Zeek opcua_binary.log | on the plant network
req_identifier_str = ReadRequest ~ BrowseRequest ! Hundreds of these in a row are somebody walking through the whole tree.

### Check
- Connect with a free OPC UA client, choose None and a guest, and see whether you get in.
- List which clients may write. Reporting should never need to.
- Look at the certificates that the server trusts, and remove those you cannot explain.

### Normal
A few clients that stay connected, and are sent the same values as they change.

### Stop
- Remove the way in marked None.
- Turn off guests, and give each client its own certificate.
- Make values read-only unless something has to set them.

### Find
On the server | The list of endpoints in its settings | Any | setting | The names differ from product to product.
Trusted certificates | A folder called pki/trusted/certs, or something like it | Any | path | Strangers' certificates often wait next door, in "rejected".

## profinet
ports: 34962-34964
also: PROFINET IO, DCP, Siemens, RPC
attack: T0846, T0830, T0814
events: ref-network-telemetry-packet-capture-and-wireshark
links: service-siemens-s7comm, attack-unauthorised-control-commands-and-safety-system-manipulation
source: PROFIBUS and PROFINET International, PROFINET | https://www.profibus.com/profinet-technology
source: CISA, PROFINET for Zeek | https://github.com/cisagov/icsnpp-profinet-io-cm
source: MITRE ATT&CK, getting in between | https://attack.mitre.org/techniques/T0830/

PROFINET ties a controller to the things it moves and measures. Hundreds of times a second it sends orders out, and gets readings back.

Those fast messages travel straight between network cards, with no internet address at all. A firewall between networks never sees them, and any device on the same switch can take part.

### Steps
who: plc = Controller | in charge | gear
who: all = The local network | every device | switch
who: v = Valve | called "valve-7" | sensor

plc > all: "Who is valve-7?"
Devices are found by name. The name is stored in the device, and can be changed over the network.
quiet: It has no address, so ordinary logs miss it. Use a capture on the same switch. ~ Two devices claim one name, or a name has changed. The line stops when it next starts up, if not before.

plc > v: "I am your controller now"
They agree on what to send and how often. This part uses ordinary addresses.
log: v | Zeek profinet_io_cm.log | on the plant network
id.resp_p = 34964
id.orig_h = 10.10.1.15 ~ 10.10.1.77 ! A second controller. A device takes orders from one.
packet_type = REQUEST

plc > v: "Open 40 per cent", without end
Each message is a few bytes. If they stop, the valve goes to its safe position.
quiet: Far too many to log. ~ The device reports that it lost its controller. Look in the controller's diagnostic list for the time.

### Check
- Compare the list of device names with the drawing of the line.
- Look for a laptop, or anything else that is not part of the line, on these switches.
- Read the controller's diagnostic list for devices that came and went.

### Normal
Utterly regular. The same devices, the same rhythm, and new connections only after a restart.

### Stop
- Keep these switches for the machine alone, with spare sockets switched off.
- Lock the cabinets.
- Use a gateway for anything that has to read values from outside.

### Find
In a capture | pn_dcp or pn_io | Any | query | In Wireshark. The first finds and names devices.
In the controller | Online and diagnostics, in TIA Portal | Any | log | Lists each device that failed, and when.

## bacnet-ip
ports: 47808
also: BACnet, building automation, HVAC, BMS
attack: T0846, T0836, T0861, T0816
events: ref-network-telemetry-zeek
links: service-modbus-tcp, attack-unauthorised-control-commands-and-safety-system-manipulation, attack-port-scanning-and-service-discovery
source: ASHRAE, BACnet | https://bacnet.org/
source: CISA, BACnet for Zeek | https://github.com/cisagov/icsnpp-bacnet
source: Nmap, what a device tells a stranger | https://nmap.org/nsedoc/scripts/bacnet-info.html

BACnet runs buildings: heating, cooling, lights, lifts and fire dampers. One program sees them all, whoever made them.

It was made for a locked plant room, and has no password in its usual form. Now the same wires often reach the office network, and a server room without cooling fails within the hour.

### Steps
who: b = Building server | sees everything | server
who: all = All controllers | on the network | router
who: a = Air handler | floor 2 | gear

b > all: "Who is there?"
A shout to everybody, with an answer from each.
log: all | Zeek bacnet_discovery.log | on the building network
pdu_service = who_is
id.orig_h = 10.30.0.5 ~ 10.30.0.77 ! Not the building server. Somebody is taking a list.

b > a: "What is the temperature?"
Each value is an object, with properties that can be read.
log: a | Zeek bacnet_property.log | on the building network
pdu_service = read_property
property = present-value
value = 21.5

b > a: "Aim for 20"
Writes have a priority from 1 to 16. A lower number wins.
log: a | Zeek bacnet_property.log | on the building network
pdu_service = write_property
value = 20 ~ 35 ! Too hot for people, and far too hot for a server room.

b > a: Nothing more, on most days
A device can also be told to restart, or to stop talking.
log: a | Zeek bacnet_device_control.log | on the building network
pdu_service = (nothing) ~ reinitialize_device ! Restarted from the network. Engineers do this now and then, on site.

### Check
- From the office network, try to reach UDP 47808. Then do the same from outside.
- Look for writes from any address but the building server's.
- Ask the building's managers who else can connect. A maintenance firm often has a modem of its own.

### Normal
The building server reads a few thousand values, round and round. Set points change with the seasons and the working day.

### Stop
- Give the building a network of its own, behind a firewall.
- Bring the maintenance firm in through your VPN, and only when they are needed.
- Ask for BACnet Secure Connect in new equipment. It adds certificates and encryption.

### Find
In a capture | bacapp | Any | query | In Wireshark.
On the server | The audit or activity list of the building software | Any | log | Shows which person changed what.
