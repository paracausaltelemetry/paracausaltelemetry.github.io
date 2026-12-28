# Registry

reviewed: 2026-12-28

## reg-run-keys
title: Run and RunOnce keys: programs that start when you sign in
also: Run Key, RunOnce, Registry Run Keys, Autorun, CurrentVersion\Run
attack: T1547.001
links: sysmon-13, evt-4657, attack-registry-run-key-persistence, art-startup-folder, persist-overview, ref-windows-autoruns-and-autorunsc
source: Microsoft, the Run and RunOnce keys | https://learn.microsoft.com/en-us/windows/win32/setupapi/run-and-runonce-registry-keys
source: MITRE ATT&CK, Registry Run Keys and Startup Folder | https://attack.mitre.org/techniques/T1547/001/

Each value under these keys is a command line, and Windows runs it when somebody signs in. Run does it every time. RunOnce does it once, and removes the value first.

Your own copy of the key, under HKCU, can be changed without being an administrator. That makes it the first place a lot of malware goes to survive a restart.

### Inside
title: What reg query prints for one person's Run key.
columns: yes
{1:HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run}
    OneDrive        {2:REG_SZ}    "C:\Program Files\Microsoft OneDrive\OneDrive.exe" /background
    {3:AudioDriver}     REG_SZ    {4:wscript.exe //B} {5:C:\Users\Sam\AppData\Roaming\sync\audio.js}

1. Whose key it is
This one belongs to one person and works only for them. The same path under HKEY_LOCAL_MACHINE works for everybody, and takes an administrator to change.

2. The kind of value
Plain text. REG_EXPAND_SZ is seen too, and may hold a name such as %APPDATA% that Windows fills in.

3. The name
Anybody can call it anything. Windows never reads the name, so "AudioDriver" proves nothing.

4. The program
A real sound driver is not a script. //B tells the script host to keep errors off the screen.

5. The file it opens
This is a folder that Sam can write to. Get this file, as it is the part that does the work.

### Which
The four keys
HKCU\...\Run | Every time this person signs in.
HKCU\...\RunOnce | The next time only, for this person.
HKLM\...\Run | Every time anybody signs in.
HKLM\...\RunOnce | The next time only, and only when an administrator signs in.

### Check
- Read the command and not the name. A script host, PowerShell or a file under AppData needs an explanation.
- Look in every profile on the computer. The key you see is only the one for the account you are using.
- Find out when it was added. Sysmon event 13 gives the time and the program that wrote it.

### Commands
```powershell Both Run keys, and the 32-bit one
'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run',
'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run',
'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run' |
  Get-ItemProperty -ErrorAction SilentlyContinue
```
```kql New values in a Run key, in Defender
DeviceRegistryEvents
| where Timestamp > ago(7d) and ActionType == "RegistryValueSet"
| where RegistryKey has @"CurrentVersion\Run"
| project Timestamp, DeviceName, InitiatingProcessFileName, RegistryKey, RegistryValueName, RegistryValueData
```

### Mistakes
- Trusting a RunOnce key because it is empty. Windows clears each value before it runs it, so an empty key may already have done its job.
- Thinking that Safe Mode changes nothing. Windows skips these keys there, unless a RunOnce name starts with a star.
- Calling every entry bad. Chat programs, updaters and file sync tools all live here.

### Find
For everybody | HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Run | Windows | registry | RunOnce is beside it.
For one person | HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Run | Windows | registry | Kept in that person's NTUSER.DAT.
For 32-bit programs | HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run | Windows | registry | Easy to forget.

## reg-winlogon
title: Winlogon Shell and Userinit: what builds your desktop
also: Winlogon Persistence, Userinit, Shell Key, Winlogon helper DLL
attack: T1547.004
links: sysmon-13, evt-4657, reg-run-keys, persist-overview
source: MITRE ATT&CK, Winlogon Helper DLL | https://attack.mitre.org/techniques/T1547/004/
source: Microsoft, automatic sign-in and the Winlogon key | https://learn.microsoft.com/en-us/troubleshoot/windows-server/user-profiles-and-logon/turn-on-automatic-logon

Two values tell Windows what to start as you sign in. Userinit prepares your session, and Shell draws the desktop and taskbar.

They have hardly changed in twenty years, and nobody opens them by accident. Anything extra in either one runs at every sign-in.

### Record
log: The Winlogon key | in HKLM
Shell = explorer.exe ~ explorer.exe, C:\ProgramData\svc\host.exe | The program that draws the desktop. ! There is a second program after the comma. The desktop still appears, so nobody notices.
Userinit = C:\Windows\system32\userinit.exe, | The program that prepares the session. The comma at the end is normal.
AutoAdminLogon = 0 ~ 1 | Whether the computer signs in by itself. ! It now signs in without asking. The password it uses may be in this same key, in plain text, under DefaultPassword.
then: Neither value has a log of its own. A change shows up in Sysmon event 13, or in Security event 4657 if somebody asked Windows to watch this key.

### Check
- Compare both values with the normal ones, letter by letter. "explorer.exe" and "expl0rer.exe" are easy to confuse.
- Look at the same key under HKCU. Shell is not there on an ordinary computer.
- See whether DefaultPassword exists. If it does, treat that password as known to everybody.

### Commands
```powershell The values that matter
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' |
  Select-Object Shell, Userinit, AutoAdminLogon, DefaultUserName
```
```powershell The same key for the person signed in
reg query "HKCU\Software\Microsoft\Windows NT\CurrentVersion\Winlogon"
```

### Normal
Shell is explorer.exe and Userinit is the full path of userinit.exe. Kiosks and shop tills are the exception, as they may start a single program in place of the desktop. There is an old Notify key too, which is not there at all on Windows 11.

### Find
Shell and Userinit | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon | Windows | registry | For the whole computer.
For one person | HKCU\Software\Microsoft\Windows NT\CurrentVersion\Winlogon | Windows | registry | A Shell value here is unusual.

## reg-services
title: The Services key: what every service runs
also: Service Registry, Service ImagePath, ServiceDll, Service Persistence, FailureCommand
attack: T1543.003, T1574.011
links: evt-7045, evt-4697, evt-7040, attack-windows-service-execution, sysmon-13, ref-windows-accesschk-and-accessenum
source: Microsoft, the Services registry tree | https://learn.microsoft.com/en-us/windows-hardware/drivers/install/hklm-system-currentcontrolset-services-registry-tree
source: MITRE ATT&CK, Windows Service | https://attack.mitre.org/techniques/T1543/003/
source: MITRE ATT&CK, Services Registry Permissions Weakness | https://attack.mitre.org/techniques/T1574/011/

Every service and driver has a key here, with the program it runs, the account it uses and when it starts. The Services window is only a view of it.

Whoever can write to one of these keys chooses what runs next time, often as SYSTEM. Changing a service that already exists makes less noise than adding a new one.

### Inside
title: The key of a real service, BITS, which downloads files in the background.
columns: yes
HKLM\SYSTEM\CurrentControlSet\Services\{1:BITS}
    {2:ImagePath}      REG_EXPAND_SZ   %SystemRoot%\System32\svchost.exe -k netsvcs -p
    {3:ObjectName}     REG_SZ          LocalSystem
    {4:Start}          REG_DWORD       0x3
    {5:FailureActions} REG_BINARY      80510100...
HKLM\SYSTEM\CurrentControlSet\Services\BITS\Parameters
    {6:ServiceDll}     REG_EXPAND_SZ   %SystemRoot%\System32\qmgr.dll

1. The short name
Logs may show this name or the friendly one, so note both.

2. What it runs
Here it is svchost.exe, a shared host. For most other services it is a program of their own.

3. The account
LocalSystem is the most powerful one on the computer. A service that needs less should have less.

4. When it starts
0 and 1 are for drivers at start-up, 2 is automatic, 3 is when needed and 4 is switched off.

5. If it crashes
This says what Windows does then. One choice is to run a command, which sits in a value called FailureCommand.

6. The code inside the host
svchost.exe is only the shell. This file is the service, so check this and not just ImagePath.

### Check
- For a service hosted by svchost.exe, read ServiceDll. It should be a signed file in System32.
- Look for a path with spaces and no quotation marks. Windows may run a different program that matches the first part of it.
- Ask who can write to the key. Ordinary users should not be able to.

### Commands
```powershell Services that run from somewhere unusual
Get-CimInstance Win32_Service |
  Where-Object PathName -notmatch 'Windows\\|Program Files' |
  Select-Object Name, StartMode, StartName, PathName
```
```powershell Who may change the key of one service
Get-Acl 'HKLM:\SYSTEM\CurrentControlSet\Services\BITS' | Format-List Owner, AccessToString
```
```kql A service whose program was changed, in Defender
DeviceRegistryEvents
| where Timestamp > ago(7d) and ActionType == "RegistryValueSet"
| where RegistryKey has @"\Services\" and RegistryValueName in~ ("ImagePath", "ServiceDll", "FailureCommand")
| project Timestamp, DeviceName, InitiatingProcessFileName, RegistryKey, PreviousRegistryValueData, RegistryValueData
```

### Mistakes
- Waiting for event 7045. It records a new service, and says nothing when an old one is changed in the registry.
- Reading the whole list. There can be more than 800 keys, so start with what changed lately.
- Forgetting drivers. They live here too, and an old signed one with a hole in it is a way into the kernel.

### Find
All services and drivers | HKLM\SYSTEM\CurrentControlSet\Services | Windows | registry | One key each.
The code of a hosted service | HKLM\SYSTEM\CurrentControlSet\Services\<name>\Parameters | Windows | registry | See ServiceDll.

## reg-ifeo
title: Image File Execution Options: one program started in place of another
also: IFEO, Debugger Key, Accessibility Hijack, Accessibility Features, sethc, utilman, Sticky Keys, SilentProcessExit
was: tech-t1546-008
attack: T1546.012, T1546.008
links: sysmon-13, sysmon-1, evt-4657, attack-rdp-abuse-and-session-hijacking, persist-overview
source: MITRE ATT&CK, Image File Execution Options Injection | https://attack.mitre.org/techniques/T1546/012/
source: MITRE ATT&CK, Accessibility Features | https://attack.mitre.org/techniques/T1546/008/
source: Microsoft, registry entries for silent process exit | https://learn.microsoft.com/en-us/windows-hardware/drivers/debugger/registry-entries-for-silent-process-exit
source: Microsoft, GFlags | https://learn.microsoft.com/en-us/windows-hardware/drivers/debugger/gflags-overview

This key was made for developers. A Debugger value under a program's name tells Windows to start the debugger instead, and to hand it the program.

Windows never checks that the "debugger" is one. The well-known trick uses the accessibility tools, because their buttons work on the sign-in screen before anybody has signed in.

### Record
log: Sysmon event 13, a registry value was set | on the computer
Image = C:\Program Files (x86)\Windows Kits\10\Debuggers\x64\gflags.exe ~ C:\Windows\System32\reg.exe | The program that wrote the value. ! A command was typed. The developer's own tool, gflags.exe, was not used.
TargetObject = HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\testapp.exe\Debugger ~ HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\utilman.exe\Debugger | The program it is for, then the value. ! utilman.exe is the accessibility button on the sign-in screen.
Details = "C:\Debuggers\windbg.exe" -g ~ C:\Windows\System32\cmd.exe | What will start in its place. ! A command window is not a debugger. This one would open as SYSTEM, with nobody signed in.
User = LAB\dev01 ~ NT AUTHORITY\SYSTEM | Who did it. ! It was done with full control of the computer already in hand.
then: The value works straight away, with no restart. Look for cmd.exe started by winlogon.exe or utilman.exe after this time.

### Which
The programs to check first
sethc.exe | Sticky Keys, opened by pressing Shift five times.
utilman.exe | The accessibility menu.
osk.exe | The on-screen keyboard.
magnify.exe | The magnifier.
narrator.exe | The screen reader.

### Check
- List every Debugger value. On a computer that nobody develops on, there should be none.
- Check that the accessibility programs are the real, signed ones. Swapping the file does the same job without touching the registry.
- Look under SilentProcessExit too. A MonitorProcess value there starts a program when another one closes.

### Commands
```powershell Every Debugger value, run as an administrator
Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options' -ErrorAction SilentlyContinue |
  Where-Object { $_.GetValue('Debugger') } |
  ForEach-Object { '{0} -> {1}' -f $_.PSChildName, $_.GetValue('Debugger') }
```
```powershell Are the accessibility programs the real ones?
'sethc', 'utilman', 'osk', 'magnify', 'narrator' | ForEach-Object {
  Get-AuthenticodeSignature "$env:SystemRoot\System32\$_.exe" } |
  Select-Object Path, Status, @{ n = 'Signer'; e = { $_.SignerCertificate.Subject } }
```

### Normal
The key itself is busy. Windows and other software keep dozens of programs listed here, mostly with settings for memory protection. Only Debugger values and the SilentProcessExit key are the worry, and a normal computer may not have the second one at all.

### Stop
- Ask for a sign-in before a Remote Desktop session opens (Network Level Authentication), so that strangers never see the buttons.
- Encrypt the disk, so that nobody can change the registry or the files from outside Windows.

### Find
Debugger values | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options | Windows | registry | There is a second copy under WOW6432Node.
Run when a program closes | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SilentProcessExit | Windows | registry | Often missing, which is fine.

## reg-appinit
title: AppInit_DLLs: one file loaded into nearly every program
also: AppInit_DLLs, AppInit, LoadAppInit
attack: T1546.010
links: sysmon-7, sysmon-13, attack-process-injection, persist-overview
source: Microsoft, AppInit DLLs and Secure Boot | https://learn.microsoft.com/en-us/windows/win32/dlls/secure-boot-and-appinit-dlls
source: MITRE ATT&CK, AppInit DLLs | https://attack.mitre.org/techniques/T1546/010/

This is an old setting. Any DLL listed here is loaded into every program that uses user32.dll, and that is nearly everything with a window.

One line therefore puts somebody's code inside your browser, your mail and your password manager. Microsoft says that few modern programs use it, while a lot of malware has.

### Record
log: The Windows key, in CurrentVersion | in HKLM
AppInit_DLLs = (empty) ~ C:\ProgramData\gfx\hook64.dll | The files to load. ! It should hold nothing. This file sits where any program can write.
LoadAppInit_DLLs = 0 ~ 1 | The on switch. ! It is on. With 0 here, the list above is ignored.
then: Secure Boot turns the whole feature off from Windows 8 onwards, whatever these two values say.

### Check
- See whether Secure Boot is on. If it is, a filled-in value does nothing, but somebody still put it there.
- Read the 32-bit copy of the key as well. A 32-bit program uses that one.
- For any DLL you find, note its signature, its hash and when it arrived.

### Commands
```powershell Both copies of the setting, and Secure Boot
'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Windows',
'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows NT\CurrentVersion\Windows' |
  Get-ItemProperty | Select-Object AppInit_DLLs, LoadAppInit_DLLs
Confirm-SecureBootUEFI
```

### Normal
An empty list and a 0. On an old server you may meet a security or accessibility product that still uses it. Ask its maker for a newer version, as the feature slows programs down and can hang them.

### Find
For 64-bit programs | HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Windows | Windows | registry | See AppInit_DLLs.
For 32-bit programs on 64-bit Windows | HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows NT\CurrentVersion\Windows | Windows | registry | The same two values.

## reg-com-hijack
title: COM hijacking: a personal entry that wins over the real one
also: COM Hijacking, CLSID Hijack, InprocServer32, Component Object Model Hijacking
attack: T1546.015
links: sysmon-13, sysmon-7, attack-dll-search-order-hijacking-and-side-loading, art-scheduled-tasks, persist-overview
source: Microsoft, HKEY_CLASSES_ROOT is a mix of two keys | https://learn.microsoft.com/en-us/windows/win32/sysinfo/hkey-classes-root-key
source: Microsoft, InprocServer32 | https://learn.microsoft.com/en-us/windows/win32/com/inprocserver32
source: MITRE ATT&CK, Component Object Model Hijacking | https://attack.mitre.org/techniques/T1546/015/

Windows programs borrow parts from each other through COM. Each part has a long number, called a CLSID, and the registry says which file provides it.

The registry has two lists: one for the whole computer, and one for each person. The personal list wins, and that person can change it without being an administrator.

### Inside
title: The same number in both lists. The program asks for it once.
{1:HKLM}\SOFTWARE\Classes\CLSID\{2:7B1E0C52-0000-4000-8000-1D2F3A4B5C6D}\InprocServer32
    (Default)         {3:C:\Windows\System32\example.dll}
{4:HKCU}\Software\Classes\CLSID\7B1E0C52-0000-4000-8000-1D2F3A4B5C6D\InprocServer32
    (Default)         {5:C:\Users\Sam\AppData\Local\Temp\cache.dll}
    ThreadingModel    Both

1. The list for everybody
Only an administrator can change it.

2. The number
It is the same in both places. (We made this one up.)

3. The real file
Signed, and in System32. For Sam, it is no longer used.

4. Sam's own list
Windows looks here first. Nothing needed approval, and nobody else on the computer is affected.

5. The file that gets loaded
It now runs inside whichever program asked, such as Explorer. No new process appears.

### Check
- Look for numbers that are in both lists. That is the pattern, whatever the file is called.
- Check the file under HKCU: where it is, who signed it and how old it is.
- Work out what asks for that number. If a scheduled task does, the code runs on a timetable.

### Commands
```powershell Numbers in this person's list that are also in the computer's
Get-ChildItem 'HKCU:\Software\Classes\CLSID' -ErrorAction SilentlyContinue |
  Where-Object { Test-Path "HKLM:\SOFTWARE\Classes\CLSID\$($_.PSChildName)\InprocServer32" } |
  ForEach-Object { '{0} {1}' -f $_.PSChildName,
    (Get-ItemProperty "$($_.PSPath)\InprocServer32" -ErrorAction SilentlyContinue).'(default)' }
```
```kql A file registered under one person's CLSID list, in Defender
DeviceRegistryEvents
| where Timestamp > ago(7d) and ActionType == "RegistryValueSet"
| where RegistryKey has "CLSID" and RegistryKey endswith "InprocServer32"
| where RegistryKey startswith "HKEY_CURRENT_USER" or RegistryKey startswith "HKEY_USERS"
| project Timestamp, DeviceName, InitiatingProcessFileName, RegistryKey, RegistryValueData
```

### Mistakes
- Looking only at HKEY_CLASSES_ROOT. It shows the two lists already mixed, so you cannot see which one won.
- Treating every personal entry as an attack. OneDrive and other programs that install for one person add a few of their own.

### Find
One person's list | HKCU\Software\Classes\CLSID | Windows | registry | Kept in that person's UsrClass.dat.
The computer's list | HKLM\SOFTWARE\Classes\CLSID | Windows | registry | Thousands of entries, nearly all from Windows.

## reg-lsa-ssp
title: LSA Security Packages: files that see passwords at sign-in
also: LSA Packages, Security Support Provider, SSP, Security Packages, mimilib
attack: T1547.005
links: attack-lsass-credential-dumping, sysmon-7, sysmon-13, evt-4657, evt-routine
source: Microsoft, registering SSP/AP DLLs | https://learn.microsoft.com/en-us/windows/win32/secauthn/registering-ssp-ap-dlls
source: MITRE ATT&CK, Security Support Provider | https://attack.mitre.org/techniques/T1547/005/
source: Microsoft, added LSA protection | https://learn.microsoft.com/en-us/windows-server/security/credentials-protection-and-management/configuring-additional-lsa-protection

LSASS is the program that checks passwords. This value lists extra files for it to load each time Windows starts, so that other companies can add ways of signing in.

A file loaded there sits beside the passwords. A false one can write down each password as people sign in, for as long as it stays.

### Record
log: The Lsa key | in HKLM
Security Packages = "" ~ "" authhelper | A list of file names, without ".dll". ! There is a name that Microsoft did not put there. LSASS will load authhelper.dll from System32 at the next start.
Notification Packages = scecli | Files that are told about each password change. Domain controllers may have more here.
RunAsPPL = 2 ~ 0 | Whether LSASS refuses files that Microsoft has not signed. ! The protection is off, so it will load whatever is listed.
then: Windows says which packages it loaded when it starts, in events 4610, 4611, 4614 and 4622. A name that is new since the last start is worth an hour of your time.

### Check
- Compare the list with a computer you trust that has the same version of Windows.
- Read the second copy of the value, under OSConfig, as either one works.
- If you find a stranger, treat every password used on that computer since then as stolen.

### Commands
```powershell What LSASS has been told to load
$lsa = 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa'
Get-ItemProperty $lsa | Select-Object 'Security Packages', 'Authentication Packages', 'Notification Packages', RunAsPPL
(Get-ItemProperty "$lsa\OSConfig" -ErrorAction SilentlyContinue).'Security Packages'
```
```powershell Packages that Windows said it loaded
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4610, 4611, 4614, 4622 } -MaxEvents 40 |
  Select-Object TimeCreated, Id, Message
```

### Normal
On Windows 11 the value is a pair of quotation marks with nothing between them. Older versions list Microsoft's own packages by name, so compare with a clean computer of the same version. Smart card, single sign-on and password-policy products add files of their own, and their makers can tell you the names.

### Stop
- Turn on LSA protection (RunAsPPL). It has been on by default for new work computers since Windows 11 22H2, but not for ones that were upgraded.
- Before you do, use its audit mode to find sign-in products that it would block.

### Find
The main list | HKLM\SYSTEM\CurrentControlSet\Control\Lsa | Windows | registry | See Security Packages.
The second list | HKLM\SYSTEM\CurrentControlSet\Control\Lsa\OSConfig | Windows | registry | The same value, often missing.
