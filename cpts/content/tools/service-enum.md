---
tool: Service enumeration
slug: service-enum
kind: technique
stages: [pre-compromise]
group: service-enum
order: 10
targets: [windows, linux]
category: Port by port enumeration cheat sheet
platforms: [linux, network]
services: [ftp, ssh, smtp, dns, smb, snmp, ldap, mssql, nfs, mysql, rdp, winrm]
ports: [21, 22, 25, 53, 139, 445, 161, 389, 1433, 2049, 3306, 3389, 5985]
tags: [enumeration, smb, ldap, snmp, nfs, rpc, banner]
attack: [T1046, T1087, T1135]
summary: After the port scan, the first move on each open service. What to run against FTP, SSH, SMTP, DNS, SMB, SNMP, LDAP, MSSQL, NFS and the rest to pull users, shares, versions and config.
references:
  - HackTricks pentesting methodology | https://hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-methodology.html
  - NSE scripts | https://nmap.org/nsedoc/
---

## FTP (21), SSH (22), SMTP (25)

```bash
# FTP: try anonymous, list, grab files
nmap -p21 --script ftp-anon,ftp-syst HOST
ftp HOST            # user: anonymous, pass: anything
# SMTP: enumerate valid users
nmap -p25 --script smtp-commands,smtp-enum-users HOST
smtp-user-enum -M VRFY -U users.txt -t HOST
```

## DNS (53)

```bash
dig axfr @HOST DOMAIN        # zone transfer
dnsenum DOMAIN --dnsserver HOST
```

## SMB (139/445) and RPC

```bash
nmap -p445 --script "smb-enum-shares,smb-enum-users,smb-os-discovery" HOST
netexec smb HOST -u '' -p '' --shares --users --pass-pol   # null session
smbclient -N -L //HOST/                 # list shares, no creds
smbclient -N //HOST/share               # connect
rpcclient -U '' -N HOST                 # then: enumdomusers, querydominfo
enum4linux-ng -A HOST
```

## SNMP (161/udp), LDAP (389)

```bash
snmpwalk -v2c -c public HOST            # try public/private community strings
onesixtyone -c /usr/share/seclists/Discovery/SNMP/common-community-strings.txt HOST
ldapsearch -x -H ldap://HOST -s base namingcontexts    # find base DN
ldapsearch -x -H ldap://HOST -b "DC=domain,DC=local"   # dump objects
```

## NFS (2049), MSSQL (1433), MySQL (3306), RDP (3389), WinRM (5985)

```bash
showmount -e HOST                       # NFS exports, then mount -t nfs
netexec mssql HOST -u sa -p 'Password1' --local-auth
mysql -h HOST -u root -p
netexec rdp HOST -u users.txt -p 'Password1'
netexec winrm HOST -u user -p 'pass'    # (Pwn3d!) means you can get a shell
```

## Oracle TNS (1521), IPMI (623), rsync (873)

```bash
# Oracle: enumerate the SID, then try default creds with ODAT
nmap -p1521 --script oracle-sid-brute HOST
odat all -s HOST                              # SID guess, default creds, more
sqlplus user/pass@HOST/SID                    # log in once you have creds
# IPMI: dump the RAKP auth hash (crackable offline), default cipher-zero bypass
nmap -sU -p623 --script ipmi-version,ipmi-cipher-zero HOST
msfconsole -q -x 'use auxiliary/scanner/ipmi/ipmi_dumphashes; set RHOSTS HOST; run'
# rsync: list and read exposed modules
nmap -p873 --script rsync-list-modules HOST
rsync -av --list-only rsync://HOST/share
```

## Notes

Always try the unauthenticated angle first: anonymous FTP, SMB null sessions, default SNMP community strings, LDAP anonymous bind, Oracle default SIDs, IPMI cipher-zero. Record every version string, every user and every share, then feed each into its own attack. [NetExec](/cpts/#tool-netexec) carries most of the SMB/LDAP/MSSQL/WinRM load once you have a credential.
