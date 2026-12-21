# Detection rules

Sigma rules, all `status: experimental`. Convert them with [sigma-cli](https://github.com/SigmaHQ/sigma-cli):

```bash
pip install sigma-cli
sigma plugin install splunk sentinel
sigma convert -t splunk detection-rules/win_certutil_download.yml
sigma convert -t kusto -p sentinelasim detection-rules/win_certutil_download.yml
```

- [Encoded PowerShell command](win_powershell_encoded_command.yml): T1059.001, T1027, medium
- [Office spawns a shell](win_office_spawns_shell.yml): T1566.001, T1204.002, high
- [Certutil download](win_certutil_download.yml): T1105, T1218, high
- [Scheduled task from a user-writable path](win_schtasks_from_temp.yml): T1053.005, medium
