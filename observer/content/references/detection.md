# Detection

reviewed: 2026-12-27

## detection-hunting-yara-rules
also: YARA rule, malware rule, scan files for a pattern, hex string
tools: YARA
links: ref-detection-hunting-sigma-rules, attack-process-injection, attack-web-shell, attack-malicious-documents-and-macros
source: YARA, writing rules | https://yara.readthedocs.io/en/stable/writingrules.html
source: YARA, running it | https://yara.readthedocs.io/en/stable/commandline.html

YARA looks for patterns inside files, or in the memory of a running program. You describe what you are looking for in a rule, and it tells you which files match.

A hash only finds one exact file, and an attacker can change a file by one letter. A good rule finds the next version too, because it looks for the parts they did not think to change.

### Inside
title: A rule for a made-up piece of malware.
rule {1:Fake_Invoice_Downloader}
{
  meta:
    {2:description = "Downloader sent with false invoices"}
    {2:date = "2026-11-20"}
  strings:
    $address = {3:"files.example/inv" ascii wide}
    $name = {3:"InvoiceHelper" nocase}
    $code = { {4:6A 40 68 ?? 30 00 00} }
  condition:
    {5:uint16(0) == 0x5A4D} and
    {6:filesize < 2MB} and
    {7:$address and ($name or $code)}
}

1. Its name
This is what you see when something matches, so say what it finds.

2. Notes for people
YARA does not use these. Write who made the rule, when, and what it was made from.

3. Text to look for
"wide" also finds the text with a gap after each letter, as Windows often stores it. "nocase" ignores capitals.

4. Bytes to look for
For parts that are not text. Two question marks stand for any byte.

5. Which kind of file
The first two bytes of every Windows program are MZ, and this is how a rule asks for them.

6. How big
A quick test that saves reading very large files.

7. What has to be true
The part that decides. One word alone would match too much, so this asks for the address and one other thing.

### Check
- Run a new rule on a folder of ordinary files first. If it matches Windows itself, it is too loose.
- When something matches, use -s to see which text it found, and where.
- Ask how easily the attacker could change each part. An address is quick to change, and the way their code works is not.

### Commands
```bash Search a folder, and show what matched
yara -r -s invoice.yar /srv/uploads
```
```bash Search a running program's memory
sudo yara invoice.yar 2304
```
```bash Count the matches in each file
yara -r -c invoice.yar /srv/uploads
```

### Mistakes
- Using text that many good programs share, such as the name of a common library.
- Expecting it to see inside a packed file. The pattern may only appear in memory, once the program is running.
- Taking no match to mean clean. It means only that this rule found nothing.
