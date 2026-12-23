# Factories, power and water

reviewed: 2026-12-23

## engineering-workstation-compromise
attack: T0886, T0859
events: evt-4624, sysmon-1
links: artefact-ot-engineering-workstation-project-archives, attack-plc-logic-modification, attack-usb-drop-and-baiting, service-siemens-s7comm
source: Mandiant, the Triton attack | https://cloud.google.com/blog/topics/threat-intelligence/attackers-deploy-new-ics-attack-framework-triton/
source: MITRE ATT&CK, Stuxnet | https://attack.mitre.org/software/S0603/
source: MITRE ATT&CK, Valid Accounts (industrial) | https://attack.mitre.org/techniques/T0859/
source: NCSC, operational technology | https://www.ncsc.gov.uk/collection/operational-technology

In a factory or a power station, one Windows computer is used to program the machines. The attacker takes over that computer, and then has everything they need to change how the machines behave.

It has the right software, the project files and the passwords, and the machines trust it. Both Stuxnet and Triton worked from a computer like this.

### Steps
who: me = Attacker | already in the office network | laptop
who: ews = Engineering computer | has the programming software | laptop
who: plc = Controllers | run the machines | gear

me > ews: Sign in with an engineer's password
A connection meant for remote support, or for sending reports to the office, is the bridge.
log: ews | Security log, event 4624 | on the engineering computer
Logon Type = 10 ! Remote Desktop, to a computer that people normally walk up to.
Account Name = eng.shared ! A shared account, so you cannot tell who it was.
Source Network Address = 10.0.4.23 ! From the office. Nothing in the office should reach here.

me > ews: Copy the project files
They describe the whole plant: which controller does what, and what the limits are.
quiet: Copying files is not recorded by default. Turn on auditing for the project folder.

me > ews: Bring in a tool
Triton's was named trilog.exe, after a genuine program for the same equipment.
log: ews | Sysmon log, event 1 | on the engineering computer
Image = C:\Users\eng\Desktop\trilog.exe ! The real one is not on somebody's desktop.
CommandLine = trilog.exe 10.10.1.15 ! The address of a controller.
ParentImage = C:\Windows\System32\cmd.exe

ews > plc: Talk to the machines
To them, this is the engineer.
log: plc | Zeek conn.log | on the plant network
id.orig_h = 10.10.1.5 ! The engineering computer. It is allowed, so look at the time of day.
id.resp_h = 10.10.1.15
id.resp_p = 102

### Check
- Speak to the people who run the plant before you do anything. Cutting off this computer may matter to safety.
- Compare the programs in the controllers with your last known good copies.
- Look for every way in: remote support, USB sticks, and computers joined to both networks.

### Normal
Engineers work at odd hours when something breaks, and suppliers connect to help. There should be a work order, or at least a phone call.

### Stop
- Let nothing in the office reach this computer directly. Go through a guarded server in between, with a second factor.
- Allow only the approved programs to run on it, and block USB sticks except for known ones.
- Give each engineer an account of their own.

### Find
Remote sign-ins | Security log, event 4624, type 10 | Windows | log | On most plants there should be almost none.
Project files | The folder used by TIA Portal, Studio 5000, EcoStruxure or similar | Windows | path | Keep copies offline, with their fingerprints.
Who talks to the controllers? | conn.log, for ports 102, 502, 44818 and 20000 | Network | log | The list of senders should be very short, and never change.

## plc-logic-modification
attack: T0843, T0889
links: artefact-plc-programs-and-logic-backups, service-siemens-s7comm, service-ethernet-ip, attack-engineering-workstation-compromise, port-102
source: MITRE ATT&CK, Program Download | https://attack.mitre.org/techniques/T0843/
source: MITRE ATT&CK, Modify Program | https://attack.mitre.org/techniques/T0889/
source: MITRE ATT&CK, Stuxnet | https://attack.mitre.org/software/S0603/
source: CISA, reading S7comm with Zeek | https://github.com/cisagov/icsnpp-s7comm

A controller, or PLC, is a small tough computer that runs a machine: a pump, an oven, a conveyor. It follows a program. The attacker sends it a different one.

The machine then does something else, perhaps only slightly. Stuxnet did so while showing the operators that all was well.

### Steps
who: me = Attacker | on the engineering computer | laptop
who: plc = Controller | runs a pump | gear
who: scr = Operator's screen | shows what is happening | building

me > plc: "Send me your program"
They read the present program first, to learn how it works.
log: plc | Zeek s7comm_upload_download.log | on the plant network
source_h = 10.10.1.5
destination_h = 10.10.1.15
block_type = Organization Block
block_number = 00001 ! The main program. It is being read, outside a planned job.

me > plc: "Here is a new one"
In this trade, "download" means sending a program to the controller.
log: plc | Zeek s7comm.log | on the plant network
rosctr_name = Job-Request
function_name = Request Download ! Somebody is changing what the machine does.

me > plc: Stop, and start again
Many controllers have to be stopped for a moment.
log: plc | Zeek s7comm.log | on the plant network
function_name = PLC Stop ! Alert on this at any hour. The operators will want to know as well.

plc > scr: "All is well"
A careful attacker makes the controller report the old numbers.
quiet: The screen cannot be trusted now. Send somebody to look at the machine itself.

### Check
- Ask the plant if a change was planned. If not, treat it as a matter of safety, and let them lead.
- Compare the program in the controller with the approved copy. The maker's software can do this for you.
- Keep a copy of what you find before you put the right one back.

### Normal
Engineers change programs during planned maintenance, a few times a year. The change is written down, and made from one computer.

### Stop
- Turn the key on the controller to RUN and take it out. Many cannot then be changed from the network.
- Set a password in the controller, and use its newer, signed connection if it has one.
- Compare the programs with the approved copies every night, by machine.

### Find
Changes being sent | s7comm.log, where function_name is Request Download, Download Block or PLC Stop | Network | log | Needs the free S7comm add-on for Zeek, from CISA.
The controller's own diary | The diagnostic buffer | Siemens PLC | log | The controller's own list of events. Read it with the maker's software.
Approved copies | Your backup of the project | Any | store | Offline, with a date and a name.

## unauthorised-control-commands-and-safety-system-manipulation
attack: T1692.001, T0836, T0831, T0880
tools: FrostyGoop, Industroyer, Triton
links: service-modbus-tcp, port-502, service-dnp3, service-iec-60870-5-104, attack-plc-logic-modification
source: Dragos, FrostyGoop | https://www.dragos.com/blog/protect-against-frostygoop-ics-malware-targeting-operational-technology/
source: Mandiant, the Triton attack | https://cloud.google.com/blog/topics/threat-intelligence/attackers-deploy-new-ics-attack-framework-triton/
source: Mandiant, Sandworm and Ukraine's power | https://cloud.google.com/blog/topics/threat-intelligence/sandworm-disrupts-power-ukraine-operational-technology/
source: MITRE ATT&CK, Industroyer | https://attack.mitre.org/software/S0604/
source: CISA, reading Modbus with Zeek | https://github.com/cisagov/icsnpp-modbus

Machines take orders over the network: open this valve, set that temperature. Many cannot check who is asking. The attacker does not change the program, but simply gives an order.

It can hurt people. In Ukraine, false orders sent with a tool called FrostyGoop left homes without heating for two days. Triton went further, and aimed at the safety system that shuts a plant down before an accident.

### Steps
who: me = Attacker | can reach the plant network | laptop
who: plc = Heating controller | speaks Modbus | gear
who: sis = Safety system | the last line of defence | shield

me > plc: Read every value
They ask for the present settings, to find out which number is which.
log: plc | Zeek modbus.log | on the plant network
id.orig_h = 10.10.1.77 ! Only the operators' computer, 10.10.1.4, should talk to this.
id.resp_h = 10.10.1.30
func = READ_HOLDING_REGISTERS

me > plc: Write a new one
There is no password. The controller does as it is told.
log: plc | Zeek modbus_detailed.log | on the plant network
func = WRITE_SINGLE_REGISTER ! An order, not a question.
address = 40
quantity = 1
request_values = 20 ! It was 70. The water in the pipes is going cold.

me > sis: Quieten the safety system
In 2017, the people behind Triton reached this far. The safety controllers found that their programs no longer matched, and shut the plant down. That is how the attack came to light.
quiet: A safety system has a diary of its own. An alarm there that nobody can explain is worth an investigation, not only a reset.

### Check
- Phone the control room. Ask what the machines are really doing, by eye.
- Let the operators run the plant by hand if they need to. Safety comes before evidence.
- List every computer that sent a write command today. More than one or two is too many.

### Normal
The operators' computer reads values every second and writes a few each day. The same computer writes to the same addresses, within the same limits.

### Stop
- Keep controllers away from the internet and the office, and list which computers may give orders. A firewall that understands Modbus can block writes from the rest.
- Keep the safety system on a network by itself, with its key turned away from "program".
- Put limits in the controller itself, so that a dangerous value is refused whoever sends it.

### Find
Orders being given | modbus.log, where func begins with WRITE | Network | log | For DNP3, look in dnp3.log for OPERATE and DIRECT_OPERATE.
The values that were sent | modbus_detailed.log | Network | log | Needs the free Modbus add-on for Zeek, from CISA.
What is in reach? | nmap -p 502,20000,2404,102 | Network | command | Ask the plant first. Some old controllers fall over when they are scanned.
