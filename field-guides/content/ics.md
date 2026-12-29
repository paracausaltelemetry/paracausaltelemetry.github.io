# Industrial control systems (ICS)

Industrial control systems run things you can touch: pumps, ovens, trains and power lines. The computers that do it are called operational technology (OT), to tell them apart from the IT in the office. This guide is for somebody who knows IT security and now has a plant to look after. Every address, name and number in the examples is made up.

## How a plant works

### The loop

A sensor measures, a controller decides, and something moves. Then it starts again, many times a second. The operator's screen only watches the loop and tells it what to aim for.

```flow
Level sensor[data]{sensor} --71 per cent full--> Controller (PLC)[compute]{plc} --close a little--> Valve[network]{valve}
Operator's screen (HMI)[app]{screen} --aim for 70--> Controller (PLC)[compute]{plc}
```

### The parts

```terms
PLC :: Programmable logic controller. A small, tough computer that runs one machine or one part of a line. Engineers give it a program, called logic.
RTU :: Remote terminal unit. Does a similar job at a far-off site such as a pumping station, and reports back by radio, mobile or cable.
DCS :: Distributed control system. Many controllers and screens sold as one, for a big plant that never stops, such as a refinery.
IED :: Intelligent electronic device. A controller made for electricity. The best known is the protection relay, which opens a breaker when it sees a fault.
Safety controller :: A separate controller that shuts the plant down safely if everything else goes wrong. The whole safety system is called an SIS.
HMI :: Human-machine interface. The screen that shows the plant to its operators, and takes their orders.
SCADA server :: Collects the values from all the controllers and feeds the screens. SCADA is mostly said of sites spread over a wide area.
Historian :: A database that keeps every value for years. The office wants to read it, which makes it a favourite bridge between the two networks.
Engineering workstation :: The Windows computer with the software and the project files. It can change any controller, so guard it above all others.
```

### What is different from IT

| | In the office | In the plant |
|---|---|---|
| What comes first | Keeping data private | Keeping people safe, then keeping the plant running |
| Age of the equipment | A few years | Often decades |
| Installing a fix | This month | At the next planned stop |
| Running a scan | Normal | Can stop a controller |
| Proving who you are | Built into most protocols | Missing from most of the older ones |

## The Purdue model

### Follow a way through

The Purdue model sorts a plant into levels, with the machines at the bottom and the office at the top. It came out of Purdue University in the early 1990s. The lower you go, the closer you are to the machine, and the less the equipment can protect itself. So the walls go between the levels.

```levels
4 and 5 :: The office :: Internet[external]{globe}, Office computer[user]{laptop}, Reports[app]{db}
wall :: Firewall
3.5 :: The stop in between (DMZ) :: Jump host[security]{server}, Update server[mgmt]{gear}, Copy of the historian[data]{db}
wall :: Firewall
3 :: The whole site :: Engineering workstation[user]{laptop}, OT sign-in server[security]{key}, Historian[data]{db}
2 :: One line or area :: Alarm server[mgmt]{alert}, Operators' screen[app]{screen}, SCADA server[app]{server}
wall :: Firewall between areas
1 :: Control :: Safety controller[security]{shield}, PLC[compute]{plc}, RTU[compute]{tower}
0 :: The machines :: Safety valve[network]{valve}, Pump or motor[network]{pump}, Sensor[data]{sensor}, Breaker[network]{breaker}
---
way :: A reading goes up
Sensor :: Says that the tank is 71 per cent full, with a current on a wire.
PLC :: Turns the current into a number, and keeps it in a register.
SCADA server :: Asks for that number every second, and shows it on the screens.
Historian :: Keeps every value, for years.
Copy of the historian :: The historian sends a copy up. Nobody in the office can reach the real one.
Reports :: The office reads the copy, and never touches the plant.
way :: An engineer works from home
Internet :: Signs in to the VPN with a second factor.
Jump host :: The only door in. It checks who they are, and keeps a record of the session.
Engineering workstation :: Has the software and the project. The laptop at home never joins the plant's network.
PLC :: Somebody on site turns its key to let the change in, then turns it back.
attack :: Ukraine, 2015
Office computer :: Staff opened a Word file that came by email. For months, the attackers looked around and collected passwords.
Operators' screen :: With those passwords they used the operators' own VPN, and moved the mouse on the screens.
Breaker :: They opened the breakers one by one. About 225,000 customers lost power.
attack :: Stuxnet, 2010
Engineering workstation :: It could arrive on a USB stick, so no firewall had to let it in.
PLC :: It added blocks of its own to the program in Siemens controllers.
Pump or motor :: The motors were told to run at the wrong speeds.
Operators' screen :: Stuxnet had recorded 21 seconds of normal readings. It played them back, so everything looked fine.
attack :: Triton, 2017
Engineering workstation :: The attackers reached the computer that programs the safety system.
Safety controller :: They tried to change its program. Some controllers noticed that something was wrong.
Safety valve :: Those controllers did their job and shut the plant down. That is how it was found.
attack :: US water, 2026
Internet :: Small controllers sat behind mobile modems, where anybody could find them.
PLC :: Some still had the maker's password. Staff were locked out, and some programs were changed.
Pump or motor :: Some places lost water pressure, some flooded, and some works were run by hand.
```

**Read:** Both of the good ways stop in the middle, at level 3.5. Each of the attacks went straight past it, or began below it.

### Level by level

| Level | What is there | The rule to keep |
|---|---|---|
| 5 and 4 | Email, staff records, planning, the internet | No direct internet for anything below this |
| 3.5, the DMZ | Jump host, copy of the historian, updates waiting to be checked | Every connection ends here and a new one begins. The first model had no such level: it was added later |
| 3 | Historian, engineering workstations, the plant's own sign-in servers | Keep its Active Directory separate from the office's |
| 2 | Screens, alarms and SCADA for one line or area | One line cannot reach another line's equipment |
| 1 | PLCs, RTUs, relays and safety controllers | Only named computers may speak to them, and fewer may change them |
| 0 | Sensors, valves, motors and breakers | Lock the cabinet |

### Zones and conduits

The standard for this work is ISA/IEC 62443. It cuts the plant a second way. A **zone** is a group of equipment with the same security needs. A **conduit** is the link between zones, and the place to put a rule.

Levels tell you how high something sits. Zones tell you what it belongs with. Two production lines are both at level 2, and should still be two zones. The safety system deserves a zone of its own.

### Where the model falls short

- A pump with its own mobile modem skips every wall on the drawing. So does a sensor that reports straight to a cloud service.
- One computer often does the work of two levels. Put it with the lower one, and guard it like that.
- The drawing shows how the plant should be. Check it against the traffic, because the two are seldom the same.

## The protocols

### Which is which

| Protocol | Port | Where you meet it | Checks who is asking |
|---|---|---|---|
| [Modbus](/observer/?id=service-modbus-tcp) | TCP 502 | Almost anywhere: pumps, meters, heating | No. A version with TLS uses port 802 |
| [Siemens S7](/observer/?id=service-siemens-s7comm) | TCP 102 | Siemens controllers | Not on older models. On newer ones, if it is switched on |
| [EtherNet/IP](/observer/?id=service-ethernet-ip) | TCP 44818, UDP 2222 | Rockwell and Allen-Bradley | Only with CIP Security |
| [PROFINET](/observer/?id=service-profinet) | Straight on Ethernet, and UDP 34964 | Machines on a production line | No |
| [DNP3](/observer/?id=service-dnp3) | TCP 20000 | Electricity and water, mostly in North America and Australia | Only with Secure Authentication |
| [IEC 104](/observer/?id=service-iec-60870-5-104) | TCP 2404 | Electricity in Europe and Asia | No, unless it runs inside TLS or a VPN |
| IEC 61850 | Straight on Ethernet, and TCP 102 | Inside electricity substations | Not by default |
| [OPC UA](/observer/?id=service-opc-ua) | TCP 4840 | Between makers, and up to the office | Yes, unless it was left on None |
| [BACnet](/observer/?id=service-bacnet-ip) | UDP 47808 | Heating, cooling and lifts in buildings | Not in its usual form |

### Modbus

Modbus dates from 1979 and is still the one you will meet most. A controller keeps its values in numbered boxes, called registers. One computer asks and the controller answers. It never speaks first.

This controller runs a pump that fills a tank. Register 40 is the speed of the pump and register 41 is the level of the tank. Ask it something, or move the pump, and watch the bytes.

```modbus
read 41 :: what is in register 41?
```

- **One byte makes the difference.** `03` reads and `06` writes. Nothing else marks an order out from a question, and there is no room in the message for a name or a password.
- **The numbers mean nothing by themselves.** Only the plant's own list of registers says that 41 is a tank. Ask for a copy.
- **Messages count from 0, and many manuals count from 1.** Register 40 here may be called 40041 on paper.

| Code | What it does | Kind |
|---|---|---|
| `1`, `2` | Read switches (coils and inputs) | Read |
| `3`, `4` | Read numbers (registers) | Read |
| `5`, `15` | Set one switch, or several | **Write** |
| `6`, `16` | Set one number, or several | **Write** |
| `43` | Ask for the maker and model | Read |
| `90` | Schneider's own, used for programs | **Anything** |
| 128 added, such as `131` | The controller refused | Refusal |

**Watch for:** Many refusals in a short time. Your own screens know which registers exist, so somebody else is guessing.

### Siemens S7

S7 is how Siemens software and screens talk to Siemens controllers. It reads and sets values, as Modbus does. It can also load a new program, and stop the controller.

The message travels inside two older wrappers, TPKT and COTP. This one reads two bytes of a data block, which is where a Siemens program keeps its values.

```record
title: "Read two bytes from data block 10." Open a part to see what it says.
[[03 00 00 1F]] [[02 F0 80]]
[[32]] [[01]] 00 00 [[00 05]] 00 0E 00 00
[[04]] 01 12 0A 10 02 [[00 02]] [[00 0A]] [[84]] [[00 00 20]]
---
TPKT :: The outer wrapper. It gives the length of the whole message: 1F in hex is 31 bytes.
COTP :: The second wrapper. F0 means that this one carries data.
S7 :: Every classic S7 message has 32 here. If you do not see it, this is something else on port 102, or the newer S7comm-plus.
Kind :: 01 is a request, 03 is an answer, and 07 is used for things like asking what the controller is.
Question number :: The answer carries the same number.
Function :: 04 reads and 05 writes. The table below has the rest.
How much :: Two bytes.
Data block :: 0A in hex is 10, so data block 10.
Area :: 84 means a data block. Inputs, outputs and memory have numbers of their own.
Where :: Counted in bits. 20 in hex is 32 bits, so it starts at byte 4.
```

| Code | Name | When you should see it |
|---|---|---|
| `F0` | Setup communication | At the start of every conversation |
| `04` | Read variable | All day long |
| `05` | Write variable | From the screens, when an operator changes something |
| `1A` to `1C` | Download | A program goes **into** the controller. Planned work only |
| `1D` to `1F` | Upload | A program is copied **out** of the controller. Backups and planned work |
| `28` | PLC control | Starts the controller, among other jobs. Planned work only |
| `29` | PLC stop | Almost never |

| Controller | What to know |
|---|---|
| S7-300, S7-400 | Classic S7. Anybody who can reach one can read and write, unless a password was set in the project |
| S7-1200, S7-1500 | Speak the newer S7comm-plus. A setting called PUT/GET lets in the classic kind, with no password at all. Leave it off |
| The same, set up with TIA Portal 17 or later | Can use TLS, so the messages are sealed and the controller proves which one it is |

### EtherNet/IP and PROFINET

**EtherNet/IP** is used by Rockwell and Allen-Bradley. The IP stands for Industrial Protocol. TCP 44818 carries questions, orders and programs. UDP 2222 carries live values, many times a second. Any device will tell a stranger its maker, model and serial number. CIP Security adds certificates and TLS, where the equipment has it.

**PROFINET** does the live part of the same job on Siemens lines. Its fast messages have no IP address at all, so a firewall never sees them and a sensor has to sit on the same switch.

### DNP3, IEC 104 and IEC 61850

These three carry electricity, and water too in the case of DNP3.

**DNP3** and **IEC 104** join a control room to distant substations. Both can report changes and give orders. In DNP3 an order comes in two halves, select and then operate, which guards against slips and not against attackers.

**IEC 61850** works inside one substation. Relays warn each other with GOOSE, a message sent to everybody on the local network within a few thousandths of a second. As it is usually set up, nothing in it proves who sent it. Its other half, MMS, uses TCP 102, the same port as Siemens S7.

| Protocol | Orders | Also worth knowing |
|---|---|---|
| DNP3 | `3` select, `4` operate, `5` and `6` operate at once | `13` is a cold restart |
| IEC 104 | Types `45` to `51` | Type `100` asks a station to report everything |

### OPC UA and BACnet

**OPC UA** lets machines from different makers share values by name. It can sign, encrypt and check certificates. It also has a setting called None that does none of these, so look for that first.

**BACnet** runs buildings. A thief may not care about your air conditioning, but a server room without cooling will not last the afternoon. The newer BACnet Secure Connect adds certificates.

## Weaknesses

### Six that keep coming up

| Weakness | What it looks like | What helps |
|---|---|---|
| Nobody asks who you are | Modbus, older S7 and the rest obey anybody who can reach them | Decide who can reach them, with a firewall |
| It faces the internet | A controller on a mobile modem, put in to save a drive | Take it off, or put a VPN in front |
| The password it came with | `1111`, or none | Change it before it goes in the cabinet |
| One flat network | The canteen till can reach the boiler | Zones, starting with the wall under the office |
| It cannot be fixed soon | An old Windows, or a controller that runs all year | Limit who can reach it, and plan the fix for the next stop |
| A supplier's way in | A modem or remote-control program nobody wrote down | One guarded way in for every supplier, off until it is needed |

### Real ones

| Equipment | What was wrong | What to do |
|---|---|---|
| Unitronics Vision, `CVE-2023-6448` | It shipped with a default password. Used against water works in 2023 | Set a password, update, and take it off the internet |
| Rockwell Logix, `CVE-2021-22681` | One secret key proved that the software was genuine. Whoever has it can pose as an engineer | Turn the key switch to Run, and use CIP Security |
| Siemens S7-1200 and S7-1500, `CVE-2022-38465` | One private key was shared by the whole family, and researchers got it out | Update the controller and TIA Portal, and turn on TLS |
| Siemens SIPROTEC relays, `CVE-2015-5374` | One crafted message makes the relay stop answering until somebody restarts it. Industroyer carried a tool for it | Update, and block UDP 50000 |
| Triconex safety controllers, `CVE-2018-7522` | A program could give itself full control of the controller | Leave the key switch in Run, and ask the maker about newer firmware |

The first two are on CISA's list of flaws known to be used in attacks. [Watchfloor](/watchfloor/) keeps that list up to date.

**Read:** Modbus has no CVE for having no password, because it works as designed. A list of CVEs will not show you your biggest hole. A list of what can reach what will.

### Attacks that reached the machines

| When | Where | How it was done |
|---|---|---|
| 2000 | Maroochy, Australia | Stolen engineering equipment was used to let out 800,000 litres of sewage |
| 2010 | Stuxnet | Changed the program in Siemens controllers, and hid the change |
| 2015 and 2016 | Ukraine | [Sandworm](/threat-actors/sandworm-team/) opened breakers by hand, then with malware that spoke the grid's own protocols |
| 2017 | A petrochemical plant | Triton went for the safety controllers, and tripped them |
| 2022 | A toolkit called INCONTROLLER | Made for Schneider and Omron controllers and for OPC UA servers |
| 2023 | Water works in the US and Ireland | [CyberAv3ngers](/threat-actors/cyberav3ngers/) found Unitronics controllers on the internet with the default password |
| January 2024 | Lviv, Ukraine | FrostyGoop sent ordinary Modbus messages to heating controllers. Part of the city had no heating for almost two days |
| December 2025 | Poland | Bad firmware broke controllers at wind and solar farms. Governments and researchers [disagree on who did it](/threat-actors/sandworm-team/) |
| March to July 2026 | United States | Programs were changed in [Rockwell, Siemens and Schneider controllers](/threat-actors/cyberav3ngers/) that faced the internet |
| October 2026 | French supermarkets | Fridges whose control pages were open to the internet were told to heat up. About 700 shops lost food |

**Read:** Very few of these needed a new flaw. Most used an ordinary message, or the maker's own software, from a place it should never have come from.

## Tools

### To watch

These only listen, so they are safe on a working plant. Feed them from a mirror port on a switch, or from a tap.

| Tool | What it gives you |
|---|---|
| Zeek with [ICSNPP](https://github.com/cisagov/ICSNPP) | A log line for every industrial message. CISA's extra parts add S7, EtherNet/IP, BACnet, OPC UA and more |
| Suricata | Alerts from rules. It understands Modbus, DNP3 and EtherNet/IP, but all three are off until you switch them on |
| [Malcolm](https://github.com/cisagov/Malcolm) | Zeek, Suricata and dashboards in one free package. It also takes a capture file somebody hands you |
| Wireshark | One message at a time. It reads nearly every protocol on this page |
| GRASSMARLIN | Draws a map from a capture. The NSA stopped work on it in 2023, so use it on saved captures only |
| Defender for IoT, Claroty, Dragos, Nozomi | Paid. They list the equipment, learn what is normal, and send alerts to your SIEM |

### To ask, with care

A scan can stop a controller. Some fail when a message reaches the wrong port, and some when too many arrive. Nmap can ask a controller for its make and model, and its own authors file the Modbus script under "intrusive".

- Start with what you can learn by listening.
- Get a yes from the people who run the plant, and have one of them beside you.
- Try it first on a spare of the same model, or during a planned stop.
- One address at a time, slowly, and never a whole range.

### To learn on

| Tool | What it is |
|---|---|
| [GRFICS](https://github.com/Fortiphyd/GRFICSv3) | A small chemical plant in 3D, with controllers, screens and a network to defend. Runs on your own computer |
| [OpenPLC](https://autonomylogic.com/) | An open-source controller in software. Write a program, then watch its Modbus traffic |
| [ICS-pcap](https://github.com/automayt/ICS-pcap) | Captures of real industrial protocols, to open in Wireshark |
| [Conpot](https://github.com/mushorg/conpot) | A fake controller that records who comes knocking |

## Hunting

### Who gives orders?

The most useful list you can make. On most plants a handful of computers ever write to a controller, and they are the same ones all year. This counts them from Zeek's Modbus log.

```bash
zeek-cut id.orig_h id.resp_h func < modbus.log | grep WRITE | sort | uniq -c | sort -rn
```

Turn the list into a Suricata rule. Set `MODBUS_CLIENT` to the computers on it, and `MODBUS_SERVER` to the controllers.

```text
alert modbus !$MODBUS_CLIENT any -> $MODBUS_SERVER 502 (msg:"Modbus write from a computer not on the list"; modbus: access write; sid:1000001; rev:1;)
```

**Watch for:** Suricata has Modbus switched off by default. Turn it on in `suricata.yaml`, or the rule stays silent.

### Stops and new programs

Each of these should match a work order. In Zeek, with the S7 part added, look in `s7comm.log` for `PLC Stop`, and in `s7comm_upload_download.log` for `Request Download`. With Defender for IoT, ask Sentinel.

```kql
SecurityAlert
| where TimeGenerated > ago(30d)
| where ProviderName == "IoTSecurity"
| where AlertName has_any ("An S7 Stop PLC Command was Sent", "Controller Stop", "Unauthorized PLC Programming", "Firmware Change Detected")
| extend Details = parse_json(ExtendedProperties)
| project TimeGenerated, AlertName, From = tostring(Details.SourceDeviceAddress), To = tostring(Details.DestinationDeviceAddress), Protocol = tostring(Details.Protocol)
```

### Across the wall

Nothing in the office should speak an industrial protocol. The firewall between the two already knows whether anything does.

```kql
CommonSecurityLog
| where TimeGenerated > ago(7d)
| where DestinationPort in (102, 502, 2404, 4840, 20000, 44818, 47808)
| where DeviceAction !in~ ("deny", "drop", "block")
| summarize Connections = count(), Controllers = dcount(DestinationIP), First = min(TimeGenerated) by SourceIP, DestinationPort
| order by Controllers desc
```

```udm
metadata.event_type = "NETWORK_CONNECTION"
security_result.action = "ALLOW"
(target.port = 102 OR target.port = 502 OR target.port = 2404 OR target.port = 4840 OR target.port = 20000 OR target.port = 44818 OR target.port = 47808)
$source = principal.ip
match:
  $source
outcome:
  $controllers = count_distinct(target.ip)
order:
  $controllers desc
```

**Tune:** Leave out the historian and the jump host once you have checked them. One computer that reaches many controllers is either your SCADA server or a scan.

### Is this one a problem?

```decide
start :: Somebody changed something on a controller
Is that computer on your list? :: no :: Phone the control room now
Did it happen during planned work? :: no :: Ask the engineer who owns it
Does the program match the saved copy? :: no :: Treat it as an incident
end :: Write it down and move on
```

## Making it safer

### Where to start

1. **Find what faces the internet.** Search your own public addresses for the ports above, and ask about mobile modems. Several of the recent attacks began there.
2. **Write down what you have.** Every controller, its version, and what it talks to. Listening for a week gives you most of it.
3. **Put a wall under the office.** Then make every connection stop at a DMZ, with no way straight through.
4. **One way in from outside.** A VPN with a second factor, then a jump host. Suppliers too.
5. **Turn the keys to Run.** Many controllers have a key switch on the front, and most refuse a new program in that position.
6. **Keep the programs somewhere safe.** A copy of each one, offline, that you have tried to restore.
7. **Watch the wall, and the network behind it.** Start with the hunts above.
8. **Plan for a bad day with the operators.** Practise running by hand, and know which cable to pull and who may pull it.

These follow the five controls that SANS drew from real attacks: a response plan, a network you can defend, knowing what is on it, safe remote access, and fixing what matters most.

### When something looks wrong

- **Ring the control room first.** They can look at the real gauge. Safety is their decision and not yours.
- **Do not unplug or restart anything yourself.** The plant may need the very thing that looks guilty.
- **Do not trust one screen.** Compare it with a gauge on the wall. Stuxnet showed its operators old readings.
- **Cut at the wall, not at the machine.** Closing the way in from the office leaves the plant running.
- **Compare each program with the safe copy** before the controller is trusted again. Observer shows [where those copies live](/observer/?id=artefact-plc-programs-and-logic-backups).

## Watch for

| Signal | Why |
|---|---|
| A new computer talking to a controller | The list hardly ever changes |
| A write, a stop or a download with no work order | Somebody else is giving [the orders](/observer/?id=attack-unauthorised-control-commands-and-safety-system-manipulation) |
| Many refusals from one controller | Somebody is guessing at registers |
| One address that visits many controllers in minutes | A scan, or a map being drawn |
| Anything on the plant network that reaches the internet | There should be no such road |
| Remote Desktop to an [engineering workstation](/observer/?id=attack-engineering-workstation-compromise) | People normally walk up to it |
| A key switch found in Program or Remote | The controller will take [a new program](/observer/?id=attack-plc-logic-modification) |
| The screen and the gauge disagree | One of them is lying |
