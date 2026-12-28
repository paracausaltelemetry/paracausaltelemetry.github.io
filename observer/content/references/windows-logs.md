# Windows logs, and what becomes of them

reviewed: 2026-12-28

## analyst-foundations-events-alerts-cases-and-incidents
title: Event, alert, incident: what is the difference?
also: event, alert, case, incident, triage, SecurityIncident, SecurityAlert
links: ref-windows-etw-event-log-sysmon-and-edr-telemetry, ref-detection-hunting-kql-for-detection-and-hunting, evt-4625
source: Microsoft, investigating incidents in Sentinel | https://learn.microsoft.com/en-us/azure/sentinel/incident-investigation
source: Microsoft, the SecurityIncident table | https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/securityincident
source: Microsoft, incidents and alerts in Defender | https://learn.microsoft.com/en-us/defender-xdr/incidents-overview
source: NIST, incident response (SP 800-61 revision 3) | https://csrc.nist.gov/pubs/sp/800/61/r3/final

An event is something that happened. An alert is a rule saying that somebody should look. An incident is a folder that holds the alerts which seem to belong together.

Each step adds an opinion, and an opinion can be wrong. When you are not sure, walk back down to the events, as they are the only part that was not guessed.

### Steps
who: host = PC-07 | writes the log | laptop
who: rule = The rule | runs every 5 minutes | app
who: soc = The analyst | opens the incident | user

host > rule: Forty events
Forty sign-ins fail in two minutes, and then one works.
log: host | Security event 4625, then 4624 | on PC-07
TargetUserName = sam
IpAddress = 192.0.2.77
then: No event says "attack". Each one is a plain fact.

rule > rule: One alert
More than 20 failures and then a success matches the rule.
log: rule | SecurityAlert | in Sentinel
AlertName = Many failed sign-ins, then a success
AlertSeverity = Medium
then: The severity was chosen when the rule was written. It knows nothing about Sam, or about today.

rule > soc: One incident
The alert is put in a folder, with any others about the same person or computer.
log: rule | SecurityIncident | in Sentinel
IncidentNumber = 4471
Status = New
AlertIds = ["b7c1..."]

soc > host: Back to the events
The analyst reads the 41 lines and asks Sam. The person had changed their password, and an old phone kept trying.
quiet: This step only exists if somebody writes it down. Put it in the incident's comments.

soc > rule: Closed, with a reason
The reason is the part that makes the rule better.
log: rule | SecurityIncident | in Sentinel
Status = Closed
Classification = BenignPositive ~ TruePositive ! Had Sam known nothing about it, this would be the start of the work and not the end.
ClassificationComment = Old phone with the previous password. Sam confirmed by phone.

### Which
How it can end
True positive | The rule was right, and it was bad.
Benign positive | The rule was right, and it was allowed.
False positive | The rule was wrong.
Undetermined | You could not tell. Say what was missing.

### Check
- Open the raw events, and see that they say what the alert says they do.
- Count people and computers, and not alerts. Ten alerts can be one laptop.
- If the evidence is missing, write "we could not see", which is not the same as "it did not happen".

### Commands
```kql How incidents were closed in the last month
SecurityIncident
| where TimeGenerated > ago(30d)
| summarize arg_max(TimeGenerated, *) by IncidentNumber
| where Status == "Closed"
| summarize Incidents=count() by Title, Classification
| sort by Incidents desc
```

### Mistakes
- Reading "High" as "a high risk to us". The rule's author did not know what this computer does.
- Counting rows in SecurityIncident. A new row is written with each change, so take the latest for each number.
- Closing without a reason. The next person starts again from nothing.

## windows-etw-event-log-sysmon-and-edr-telemetry
title: From a program to your screen: how a Windows event travels
also: etw, event tracing for windows, windows event forwarding, wef, edr sensor, telemetry pipeline
links: ref-windows-windows-event-logs-and-audit-policy, ref-windows-sysmon-architecture-configuration-and-event-model, evt-1100, evt-104, evt-4719
source: Microsoft, about event tracing | https://learn.microsoft.com/en-us/windows/win32/etw/about-event-tracing
source: Microsoft, Windows Event Forwarding for finding intruders | https://learn.microsoft.com/en-us/windows/security/operating-system-security/device-management/use-windows-event-forwarding-to-assist-in-intrusion-detection
source: Microsoft, how long log data takes to arrive | https://learn.microsoft.com/en-us/azure/azure-monitor/logs/data-ingestion-time

Something happens on a computer, and later a line shows up in your search. In between are four or five steps, and any of them can drop it.

If a search finds nothing, that has two meanings: it did not happen, or it did not arrive. You need to know the steps to tell which.

### Steps
who: app = Windows | something happens | laptop
who: log = The event log | a file on the disk | app
who: col = Collector | gathers from many | server
who: siem = Your search | where you look | app

app > log: Somebody has to be listening
Parts of Windows offer events through a system called ETW. If nothing has asked for them, they are never made.
quiet: Nothing says "this was not recorded". Check the audit policy, or the Sysmon settings. ~ Somebody has turned the setting off. That does leave a trace: event 4719.

log > log: It waits in a file
The Security log is a file with a fixed size. When it is full, the oldest events go.
log: log | Properties of the log
LogMode = Circular
MaximumSizeInBytes = 20971520
then: That is 20 MB. On a busy server, it may be a few hours.

log > col: It is sent on
An agent, or Windows Event Forwarding, takes a copy. In its normal mode, forwarding sends five at a time, or every 15 minutes.
quiet: A laptop that is switched off sends nothing, and catches up later. ~ An agent that has been stopped sends nothing, and does not catch up.

col > siem: It is cut into columns
Names are changed to match your other logs, and some details are left out.
log: siem | One row in the table
TimeGenerated = 2026-12-02 09:14:31
ingestion_time() = 2026-12-02 09:14:52 ~ 2026-12-03 01:20:07 ! It came 16 hours late. A rule that looked at the last hour has already run, and missed it.

### Check
- Look on the computer itself first. If the event is there and not in your search, the fault is on the way.
- Compare the newest event from this computer with the newest from its neighbours.
- For each important log, know who would notice if it stopped. An empty chart looks just like a quiet day.

### Commands
```powershell The logs on this computer: how big, how full and how far back
'Security', 'System', 'Microsoft-Windows-PowerShell/Operational', 'Microsoft-Windows-Sysmon/Operational' | ForEach-Object {
  $log = Get-WinEvent -ListLog $_ -ErrorAction SilentlyContinue
  $first = Get-WinEvent -LogName $_ -Oldest -MaxEvents 1 -ErrorAction SilentlyContinue
  [pscustomobject]@{ Log = $_; On = $log.IsEnabled; MB = $log.MaximumSizeInBytes / 1MB; Oldest = $first.TimeCreated }
}
```
```kql Computers that have gone quiet
Heartbeat
| where TimeGenerated > ago(14d)
| summarize LastSeen=max(TimeGenerated) by Computer
| where LastSeen < ago(1d)
| sort by LastSeen asc
```

### Mistakes
- Sorting by when it arrived. Use the time from the computer, and keep the other one for finding delays.
- Collecting the same log twice, through an agent and through forwarding. Your counts double.
- Expecting your security product and Windows to agree. They watch from different places, and each misses some things.

## windows-sysmon-architecture-configuration-and-event-model
title: Sysmon: how to set it up, and what you will not see
also: sysmon config, sysmonconfig, sysmon configuration, built-in Sysmon
tools: *Sysmon
links: sysmon-1, sysmon-3, sysmon-255, sysmon-4, ref-windows-etw-event-log-sysmon-and-edr-telemetry
source: Microsoft, Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
source: Microsoft, Sysmon built into Windows | https://learn.microsoft.com/en-us/windows/security/operating-system-security/sysmon/overview
source: SwiftOnSecurity, a well-known starting file | https://github.com/SwiftOnSecurity/sysmon-config

Sysmon is a free service from Microsoft that writes detailed events: which program started which, what it connected to, and what it changed. On Windows 11 and Server 2025, it can now be turned on as a part of Windows.

Its settings file decides what it writes. Two companies that both "have Sysmon" may see very different things.

### Inside
title: A small settings file.
columns: yes
<Sysmon {1:schemaversion="4.82"}>
  <HashAlgorithms>{2:sha256}</HashAlgorithms>
  <EventFiltering>
    <ProcessCreate {3:onmatch="exclude"}>
      <Image condition="is">{4:C:\Program Files\Acme\poll.exe}</Image>
    </ProcessCreate>
    <NetworkConnect {5:onmatch="include"}>
      <Image condition="begin with">C:\Users\</Image>
    </NetworkConnect>
    <ImageLoad {6:onmatch="include" />}
  </EventFiltering>
</Sysmon>

1. The version of the file
Not the version of Sysmon. An old file still works with a new Sysmon.

2. Fingerprints
One kind is enough for most people. Each extra kind takes work for every program that starts.

3. Everything except
All new programs are written down, apart from the ones listed.

4. The exception
Give the whole path. If you left out one file name anywhere, an attacker would only have to use that name.

5. Only these
Connections are written down when the program is under C:\Users. The rest are not, and nothing tells you so.

6. Only these, and the list is empty
So nothing at all. This is how you turn one kind of event off.

### Which
What most people turn on first
1, a program started | Everything, less a few noisy ones.
3, a connection | Only for programs that should not be connecting.
11, a file was made | Folders where people download, and places that start things.
13, a registry value was set | The keys that start things.
22, a name was looked up | Everything, less the busiest names.
7 and 10, a DLL loaded, or a process opened | Very noisy. Only for named targets.

### Check
- Ask Sysmon which settings it is using now. The file in your folder may not be the one it was given.
- Test each part. Do the thing on purpose, and see that the event arrives in your search.
- Watch for events 16, 4 and 255: settings changed, service stopped, and events lost.

### Commands
```powershell The settings in use, as an administrator
sysmon64.exe -c
```
```powershell Load a new file
sysmon64.exe -c C:\Tools\sysmonconfig.xml
```
```powershell How many of each event in the last day?
Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-Sysmon/Operational'; StartTime = (Get-Date).AddDays(-1) } |
  Group-Object Id -NoElement | Sort-Object Count -Descending
```

### Mistakes
- Copying a file from the internet and never reading it again. Its exceptions were written for somebody else's computers.
- Installing the download beside the built-in one. Microsoft says that the two do not work together.
- Thinking that it stops anything. It watches, and it does not hide from an administrator who wants it gone.

## windows-windows-event-logs-and-audit-policy
title: Windows event logs, and choosing what they record
also: event viewer, audit policy, .evtx, Security.evtx, advanced audit policy
tools: auditpol
links: evt-4719, evt-1102, evt-4688, evt-4624, evt-routine, ref-windows-windows-triage-utilities-tasklist-sc-wevtutil-reg-and-schtasks, ref-windows-etw-event-log-sysmon-and-edr-telemetry
source: Microsoft, what to audit | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/audit-policy-recommendations
source: Microsoft, auditpol get | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/auditpol-get
source: Microsoft, questions about advanced auditing | https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/advanced-security-auditing-faq
source: Microsoft, Windows Event Log | https://learn.microsoft.com/en-us/windows/win32/wes/windows-event-log

Windows keeps several hundred logs. Three of them matter most: Security (who did what), System (services and drivers) and PowerShell's own.

The Security log only holds what the audit policy asks for. Out of the box, it does not record programs starting, and that is the one that analysts miss most.

### Inside
title: Part of what auditpol /get /category:* prints.
columns: yes
{1:Category/Subcategory}                      {2:Setting}
Logon/Logoff
  Logon                                   {3:Success and Failure}
  Special Logon                           Success
Detailed Tracking
  Process Creation                        {4:No Auditing}
Object Access
  File Share                              No Auditing
  {5:Other Object Access Events}              Success
Policy Change
  Audit Policy Change                     {6:Success}

1. The groups
There are nine, with about sixty settings inside them. Set the small ones and leave the groups alone.

2. The answer
This is what Windows is doing now, wherever the setting came from.

3. Both
You get 4624 for a sign-in that works, and 4625 for one that fails.

4. Nothing
So there will be no event 4688. Turn this on, and turn on command lines with it.

5. Where scheduled tasks hide
Events 4698 to 4702 belong to this, and the name does not help.

6. Leave this on
It writes event 4719 when somebody changes the list.

### Which
The first ones to turn on
Process Creation | 4688, each program that starts.
Logon, Special Logon | 4624, 4625 and 4672, on every computer.
Other Object Access Events | 4698, a new scheduled task.
Security Group Management | 4728 and 4732, somebody joined a group.
User Account Management | 4720 and 4738, an account was made or changed.
Directory Service Changes | 5136, on domain controllers.
Kerberos (both of them) | 4768 and 4769, on domain controllers.

### Check
- Run auditpol on the computer itself. A policy that was sent out is not always a policy that arrived.
- See how far back the Security log goes. If that is less than a day, make it bigger or send it somewhere.
- Look for gaps in the record numbers (EventRecordID), which should go up by one each time.

### Commands
```powershell What is recorded now, as an administrator
auditpol /get /category:*
```
```powershell Record programs starting, with their command lines
auditpol /set /subcategory:"Process Creation" /success:enable
reg add HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
```
```powershell Read a log file from another computer
Get-WinEvent -Path C:\Cases\Security.evtx -MaxEvents 50 | Select-Object TimeCreated, Id, RecordId, Message
```

### Mistakes
- Mixing the old nine settings with the new sixty. Turn on "Force audit policy subcategory settings", or the old ones can win.
- Turning everything on. The log fills in an hour, and the event you want has already gone.
- Copying an .evtx file and reading it on a computer without the same software. The words come from that software, so some messages will be blank. The details are still there.

### Find
The files | C:\Windows\System32\winevt\Logs\ | Windows | path | One .evtx for each log.
