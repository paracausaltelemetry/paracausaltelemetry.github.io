# Searching

reviewed: 2026-12-28

## detection-hunting-kql-for-detection-and-hunting
title: KQL: searching in Sentinel and Defender
also: kusto, kusto query language, advanced hunting, log analytics query, kql cheat sheet
tools: KQL
links: ref-detection-hunting-splunk-spl-for-detection-and-hunting, ref-detection-hunting-sigma-rules, ref-analyst-foundations-events-alerts-cases-and-incidents, attack-password-spraying
source: Microsoft, KQL | https://learn.microsoft.com/en-us/kusto/query/?view=microsoft-fabric
source: Microsoft, KQL that runs fast | https://learn.microsoft.com/en-us/kusto/query/best-practices?view=microsoft-fabric
source: Microsoft, looking for text | https://learn.microsoft.com/en-us/kusto/query/datatypes-string-operators?view=microsoft-fabric
source: Microsoft, hunting in Defender | https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-overview

KQL is the language for asking questions in Microsoft Sentinel and Defender. You name a table, then pass the rows down through a line of steps, each with a | in front.

It only reads, so you cannot break anything by trying. Most useful searches are made of the same six words.

### Inside
title: One search: which addresses tried many accounts?
{1:SigninLogs}
{2:| where TimeGenerated > ago(1h)}
{3:| where ResultType != "0"}
{4:| summarize Tries=count(), Accounts=dcount(UserPrincipalName) by IPAddress}
{5:| where Accounts > 10}
{6:| sort by Accounts desc}

1. The table
Everything starts with one. Type its name alone, with | take 10, to see what is in it.

2. The time
Put this first. It cuts the work more than anything else.

3. What to keep
In this table, 0 means that the sign-in worked. This keeps the rest.

4. Count
One row for each address: how many tries, and how many different accounts.

5. Keep again
This works on the counts and not on the sign-ins. The number 10 is a guess to be tuned.

6. Worst first
An address at the top with 200 accounts and 210 tries is a password spray.

### Which
The words to learn first
where | Keep some rows.
project | Keep some columns.
extend | Add a column.
summarize ... by | Count or group.
join, lookup | Bring in a second table.
take | Show me a few.
has | This whole word is in there. Fast.
contains | These letters are somewhere in there. Slow.
=~ and in~ | The same, ignoring capitals.

### Check
- Look at ten raw rows before you count anything. The column may not hold what its name says.
- Know which time column the table has. Sentinel's tables use TimeGenerated, and Defender's use Timestamp.
- Test a rule on something that should match and something that should not.

### Commands
```kql A sign-in that worked after many that did not
let failed = SigninLogs
  | where TimeGenerated > ago(1d) and ResultType != "0"
  | summarize Failures=count(), LastFailure=max(TimeGenerated) by UserPrincipalName, IPAddress
  | where Failures >= 10;
SigninLogs
| where TimeGenerated > ago(1d) and ResultType == "0"
| join kind=inner failed on UserPrincipalName, IPAddress
| where TimeGenerated between (LastFailure .. (LastFailure + 30m))
| project TimeGenerated, UserPrincipalName, IPAddress, Failures, AppDisplayName
```
```kql Programs seen on only one or two computers this week
DeviceProcessEvents
| where Timestamp > ago(7d)
| summarize Computers=dcount(DeviceId), First=min(Timestamp), Example=any(FolderPath) by SHA256, FileName
| where Computers <= 2
| sort by First desc
```
```kql Which tables have anything in them?
search *
| where TimeGenerated > ago(1h)
| summarize Rows=count() by $table
| sort by Rows desc
```

### Mistakes
- Looking for part of a word with has. It matches whole words, so has "shell" does not find powershell.
- Joining two big tables. Cut both down first, and put the smaller one on the left.
- Asking Defender for last quarter. It normally keeps 30 days for searching.

## detection-hunting-splunk-spl-for-detection-and-hunting
title: SPL: searching in Splunk
also: spl, splunk query, splunk search, search processing language, splunk cheat sheet
tools: Splunk
links: ref-detection-hunting-kql-for-detection-and-hunting, ref-detection-hunting-sigma-rules, evt-4625, evt-4688
source: Splunk, getting started with search | https://help.splunk.com/en/splunk-enterprise/search/search-manual/9.1/search-overview/get-started-with-search
source: Splunk, writing better searches | https://help.splunk.com/en/splunk-enterprise/search/search-manual/10.0/optimizing-searches/write-better-searches
source: Splunk, wildcards | https://help.splunk.com/en/splunk-enterprise/search/search-manual/10.0/search-primer/wildcards
source: Splunk, the join command and its limits | https://help.splunk.com/en/splunk-enterprise/spl-search-reference/10.0/search-commands/join
source: Splunk, the stats command | https://help.splunk.com/en/splunk-enterprise/spl-search-reference/10.0/search-commands/stats
source: Splunk, the tstats command | https://help.splunk.com/en/splunk-enterprise/spl-search-reference/10.0/search-commands/tstats

SPL is Splunk's language. The first line finds events, and each command after a | does something to what came out of the one before.

Splunk stores what it is given and works out most columns when you search. That makes it forgiving about untidy logs, and slow if you ask for too much.

### Inside
title: One search: accounts that failed many times and then got in.
{1:index=windows sourcetype=XmlWinEventLog} {2:EventCode IN (4624, 4625)} {3:earliest=-1h}
{4:| eval ok=if(EventCode=4624, 1, 0)}
{5:| stats count AS tries, sum(ok) AS worked BY TargetUserName, IpAddress}
{6:| where tries >= 10 AND worked = 1}

1. Where to look
Always name the index and the source type. Without them, Splunk opens far more than it needs.

2. Which events
Failed sign-ins and good ones. Filter here, before the first |, as much as you can.

3. How far back
The last hour. This wins over the time picker on the page.

4. Make a column
It is 1 for a sign-in that worked, and 0 for one that failed.

5. Count, for each account and address
After stats, only the columns named here are left. The events themselves are gone.

6. Keep the odd ones
Many tries, and one that worked. where compares columns. Use search for simple words.

### Which
The commands to learn first
table | Show these columns.
stats ... BY | Count or group.
eval | Make or change a column.
rex | Pull a column out of plain text.
lookup | Add facts from a list, such as who owns a computer.
timechart | Count over time, for a chart.
eventstats | Count, and keep the events as well.
tstats | Count from the index alone. Much faster, but only for columns that were indexed.

### Check
- Run the first line alone, and read a few raw events.
- Check the names of your columns. They depend on the add-on that reads the log, so a search from the internet may find nothing.
- Look at how long it took and how many events it opened (Job, then Inspect job).

### Commands
```text A program with an odd parent
index=windows sourcetype=XmlWinEventLog EventCode=4688 earliest=-24h
| eval parent=lower(replace(ParentProcessName, ".*\\\\", "")), child=lower(replace(NewProcessName, ".*\\\\", ""))
| where parent IN ("winword.exe", "excel.exe", "outlook.exe") AND child IN ("cmd.exe", "powershell.exe", "wscript.exe", "mshta.exe")
| table _time, host, SubjectUserName, parent, child, CommandLine
```
```text What has each computer sent today? Very fast
| tstats count, max(_time) AS last WHERE index=* earliest=@d BY host, index, sourcetype
| convert ctime(last)
```
```text Connections at an even pace
index=firewall action=allowed earliest=-6h
| sort 0 src_ip, dest_ip, _time
| streamstats current=f last(_time) AS before BY src_ip, dest_ip
| eval gap=_time-before
| stats count, avg(gap) AS average, stdev(gap) AS spread BY src_ip, dest_ip
| where count > 20 AND spread < average * 0.1
```

### Mistakes
- Starting with a star, as in *shell.exe. Splunk then has to read everything.
- Using join or a search inside a search. Both stop at a limit without making a fuss, and stats can usually do the job.
- Writing and when you mean AND. In lower case, it is just another word to look for.

## detection-hunting-sigma-rules
title: Sigma: one detection rule for any search tool
also: sigma rule, sigmahq, sigma-cli, pysigma, detection as code
tools: Sigma
links: ref-detection-hunting-kql-for-detection-and-hunting, ref-detection-hunting-splunk-spl-for-detection-and-hunting, ref-detection-hunting-yara-rules, evt-4688, attack-scheduled-task-persistence
source: Sigma, how a rule is written | https://sigmahq.io/docs/basics/rules.html
source: Sigma, log sources | https://sigmahq.io/docs/basics/log-sources.html
source: Sigma, modifiers | https://sigmahq.io/docs/basics/modifiers.html
source: Sigma, conditions | https://sigmahq.io/docs/basics/conditions.html
source: Sigma, processing pipelines | https://sigmahq.io/docs/digging-deeper/pipelines.html

A Sigma rule describes something worth finding, in a plain text file. A converter then turns it into a search for Splunk, Sentinel, Elastic or whatever you use.

People share thousands of them for free. A rule tells you what somebody thought was worth looking for, and that is useful even if you never convert it.

### Inside
title: A whole rule.
columns: yes
title: Scheduled Task That Runs From A User's Folder
{1:status: test}
{2:logsource:}
    category: process_creation
    product: windows
detection:
    {3:selection:}
        Image{4:|endswith}: '\schtasks.exe'
        CommandLine{4:|contains|all}:
            - '/create'
            - '\AppData\'
    {5:filter_updater:}
        ParentImage: 'C:\Program Files\Acme\update.exe'
    {6:condition: selection and not filter_updater}
{7:falsepositives:}
    - Programs that install for one person
level: medium

1. How finished it is
stable, test or experimental. Expect to tune the last two.

2. Which log
It names a kind of log, and not a table. The converter looks up where yours is kept.

3. What to match
Everything in one block must be true. The items in a list are choices, unless you add all.

4. How to match
endswith, contains, startswith and re change the comparison. Capital letters make no difference.

5. What to leave out
A block of its own, so that anybody can see what was excused.

6. Put together
This is the rule. The blocks above only have names.

7. What will set it off by mistake
Read this before you turn it on.

### Which
Words on the end of a column name
contains, startswith, endswith | Part of the text.
all | Every item in the list, and not just one.
re | A regular expression.
base64offset | The text, after it has been encoded.
cidr | An address in this range.
windash | Both -x and /x.

### Check
- Do you collect the log that it needs? If not, the search will run for ever and find nothing.
- Read the search that comes out. A column that your system does not have is a rule that never fires.
- Do the thing on a test computer, and see the rule find it.

### Commands
```bash Install the converter, then turn a rule into a Splunk search
pip install sigma-cli
sigma plugin install splunk
sigma convert -t splunk -p splunk_windows rule.yml
```
```bash The same rule for Defender
sigma plugin install kusto
sigma convert -t kusto -p microsoft_xdr rule.yml
```

### Mistakes
- Leaving out -p. The pipeline is what turns Sigma's column names into yours.
- Trusting the level. It is the author's opinion of the behaviour, and not of your network.
- Turning on a thousand rules on Monday. By Friday, nobody reads any of them.
