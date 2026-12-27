// Suggestions as you type: the language's own words, each with a few plain
// words on what it does, and the names already in the player's script. The
// page loads this on the first key press. It only sees the player's code, so
// it cannot give a level's answer away. Lists run from most to least useful.
// tests/breakpoint tries every word in the engine, so none can be offered that
// would not run.

const list = (text) => text.trim().split("\n").map((row) => { const at = row.indexOf(": "); return { word: row.slice(0, at).trim(), note: row.slice(at + 2) }; });

const PYTHON = {
  keywords: list(`
    if: run lines only when something is true
    for: repeat lines for each item
    in: is it one of these?
    while: repeat for as long as something is true
    else: when nothing above was true
    elif: otherwise, if this is true
    def: make a function
    return: hand a value back
    import: load a module
    from: load part of a module
    with: open something, then close it after
    as: give it a name
    not: turn true into false
    and: both must be true
    or: either will do
    True: yes
    False: no
    None: no value
    continue: go on to the next item
    break: leave the loop
    try: run lines that may fail
    except: what to do if they fail
    finally: always run these lines
    raise: stop with an error
    class: make your own type
    pass: do nothing
    lambda: a small function with no name
    assert: stop unless this is true
    global: use the name outside the function
    yield: hand back one value at a time
    del: remove a name or an item
    is: are they the same object?`),
  words: list(`
    print: show a value
    len: how many items or letters
    int: turn text into a whole number
    range: count through numbers
    open: open a file
    input: read one line of typed text
    sorted: a copy in order
    str: turn a value into text
    set: items with no repeats
    list: items in order
    dict: values looked up by key
    enumerate: each item with its position
    sum: add the numbers up
    max: the largest
    min: the smallest
    float: turn text into a decimal number
    any: is at least one true?
    all: are they all true?
    zip: go through two lists side by side
    round: round a number
    isinstance: is it this type?
    type: what type is it?
    tuple: a list that cannot change
    bytes: raw bytes
    reversed: go through it backwards
    abs: the size of a number, without its sign
    ord: the number behind a letter
    chr: the letter for a number
    hex: a number in base 16
    bin: a number in base 2
    map: run a function on each item
    filter: keep the items that pass
    ValueError: the error for a bad value
    KeyError: the error for a missing key
    FileNotFoundError: the error for a missing file
    Exception: any ordinary error`),
  modules: list(`
    re: find patterns in text
    json: read and write JSON
    csv: read and write CSV files
    sys: arguments, typed input and exit
    os: files, folders and the environment
    collections: counters and other handy types
    datetime: dates and times
    hashlib: SHA-256 and other hashes
    base64: decode and encode Base64
    ipaddress: work with IP addresses
    urllib: take web addresses apart
    pathlib: paths as objects
    math: square roots, logs and rounding
    itertools: tools for loops
    functools: tools for functions
    string: letters, digits and punctuation
    struct: unpack binary data
    hmac: sign a message with a key
    secrets: random values fit for passwords
    random: random numbers
    shlex: split a command line safely
    html: make text safe to put in a page
    dataclasses: classes that mostly hold data
    sqlite3: a small database
    textwrap: wrap and indent text
    bisect: find a place in a sorted list fast
    time: the clock, and waiting`)
};
// What comes after a dot. The key is what the test tries it on.
const PYTHON_MEMBERS = {
  "''": list(`
    split: cut the text into a list
    strip: take the spaces off both ends
    startswith: does it begin with this?
    endswith: does it end with this?
    lower: in small letters
    upper: in capitals
    replace: swap one piece of text for another
    join: put a list together, with this between
    rstrip: take the spaces off the end
    lstrip: take the spaces off the start
    splitlines: cut it into lines
    find: where the text first appears, or -1
    count: how many times it appears
    isdigit: is it all digits?
    title: a capital on every word
    zfill: pad with zeros at the front
    partition: cut it in three, at the first match
    encode: turn the text into bytes`),
  "[]": list(`
    append: add one item to the end
    sort: put the list in order
    extend: add every item of another list
    insert: add an item at a position
    pop: take an item off, and hand it back
    remove: take out the first match
    reverse: turn the list round
    index: the position of an item`),
  "{}": list(`
    get: the value for a key, or a default
    items: each key with its value
    keys: every key
    values: every value
    setdefault: the value for a key, set first if missing
    update: add the pairs from another dictionary`),
  "set()": list(`
    add: put one item in
    discard: take an item out, if it is there
    union: items in either set
    intersection: items in both sets
    difference: items in this set only`),
  "open('f')": list(`
    read: the whole file as text
    readlines: the file as a list of lines
    write: put text in the file
    close: finish with the file`),
  "b''": list(`
    decode: turn the bytes into text
    hex: the bytes as hex`),
  "re.search('a', 'a')": list(`
    group: the text that matched
    groups: every part in brackets`)
};
const PYTHON_MODULES = {
  re: list(`
    search: the first match anywhere, or None
    findall: every match, as a list
    fullmatch: only if all of the text matches
    match: only at the start of the text
    sub: replace every match
    finditer: every match, one at a time
    compile: keep a pattern to use again
    split: cut the text at every match
    IGNORECASE: capitals do not matter`),
  json: list(`
    loads: turn JSON text into values
    dumps: turn values into JSON text
    load: read JSON from a file
    dump: write JSON to a file
    JSONDecodeError: the error for broken JSON`),
  csv: list(`
    DictReader: each row, looked up by column name
    reader: each row as a list
    DictWriter: write rows by column name
    writer: write rows as lists`),
  sys: list(`
    argv: the arguments, after the script's name
    stdin: typed or piped input
    exit: stop the script
    stderr: where error messages go
    stdout: where output goes`),
  os: list(`
    path: work with file paths
    listdir: the names in a folder
    walk: every folder inside a folder
    environ: environment variables
    stat: a file's size, times and permissions
    remove: delete a file`),
  collections: list(`
    Counter: count how often each item appears
    defaultdict: a dictionary that fills in missing keys
    deque: a list that is quick at both ends
    namedtuple: a tuple with named parts`),
  datetime: list(`
    datetime: a date with a time
    timedelta: a length of time
    date: a date on its own
    timezone: a time zone`),
  hashlib: list(`
    sha256: a SHA-256 hash
    sha512: a SHA-512 hash
    pbkdf2_hmac: a slow hash for passwords
    md5: an MD5 hash, no longer safe`),
  base64: list(`
    b64decode: turn Base64 into bytes
    b64encode: turn bytes into Base64`),
  ipaddress: list(`
    ip_address: one address
    ip_network: a range of addresses`)
};

const BASH = {
  keywords: list(`
    if: run lines only when a command works
    then: what to do if it does
    fi: the end of an if
    for: repeat lines for each word
    in: the words to go through
    do: the start of a loop's lines
    done: the end of a loop
    while: repeat for as long as a command works
    until: repeat until a command works
    else: what to do otherwise
    elif: otherwise, if this works
    case: pick by pattern
    esac: the end of a case
    function: make a function`),
  words: list(`
    echo: print a line
    read: read a line into a variable
    grep: keep the lines that match
    sort: put lines in order
    awk: work on the columns of each line
    sed: change text in each line
    cut: keep some columns of each line
    uniq: join up lines that repeat
    printf: print with a layout
    declare: make a variable of a set kind
    local: a variable that stays in the function
    continue: go on to the next turn of the loop
    break: leave the loop
    exit: stop the script
    return: leave the function
    cat: print a file
    head: the first lines
    tail: the last lines
    tr: swap or delete characters
    wc: count lines, words or letters
    find: look for files
    base64: encode or decode Base64
    sha256sum: a file's SHA-256 hash
    basename: the last part of a path
    dirname: the path without its last part
    mapfile: read lines into an array
    export: pass a variable to other programs
    shift: drop the first argument
    date: the date and time
    stat: a file's size, owner and permissions
    ls: the names in a folder
    test: check a file or compare values
    mkdir: make a folder
    touch: make an empty file
    chmod: change who may use a file
    rm: delete a file
    cp: copy a file
    mv: move or rename a file
    tee: print it and save it too
    xargs: turn lines into arguments
    paste: join files side by side
    diff: how two files differ
    comm: lines two sorted files share
    seq: count through numbers
    strings: the readable text in a binary
    xxd: show a file as hex
    trap: run something when the script ends
    set: change how the shell behaves
    true: do nothing, and succeed
    false: do nothing, and fail`)
};

const POWERSHELL = {
  keywords: list(`
    foreach: repeat for each item
    if: run lines only when something is true
    else: when nothing above was true
    elseif: otherwise, if this is true
    function: make a function
    param: the values a function takes
    return: hand a value back
    continue: go on to the next item
    break: leave the loop
    while: repeat for as long as something is true
    try: run lines that may fail
    catch: what to do if they fail
    finally: always run these lines
    throw: stop with an error
    switch: pick by value
    class: make your own type
    enum: a fixed set of names`),
  words: list(`
    Get-Content: read a file
    ForEach-Object: do something with each item
    Sort-Object: put items in order
    Where-Object: keep the items that match
    Import-Csv: read a CSV file
    Write-Output: show a value
    Select-Object: pick properties, or the first few
    Get-ChildItem: the files in a folder
    Group-Object: gather items that share a value
    Get-WinEvent: read the event logs
    Measure-Object: count, add up or average
    ConvertFrom-Json: turn JSON text into objects
    ConvertTo-Json: turn objects into JSON text
    Select-String: find text that matches
    Test-Path: does the file exist?
    Get-Date: the date and time
    Set-Content: write a file
    Add-Content: add lines to a file
    Join-Path: put a path together
    Split-Path: take a path apart
    Get-FileHash: a file's SHA-256 hash
    Get-Process: the programs running now
    Get-Service: the services on this computer
    Get-ScheduledTask: the scheduled tasks
    Get-NetTCPConnection: the open connections
    Get-LocalUser: the accounts on this computer
    Get-Item: one file or registry key
    Get-ItemProperty: the values in a registry key
    Get-Acl: who may use a file
    New-Object: make an object of a given type
    New-TimeSpan: the time between two dates
    Write-Host: show text on the screen only
    Write-Error: report an error
    Write-Warning: show a warning
    Format-Table: show objects as a table
    Export-Csv: write a CSV file
    ConvertFrom-Csv: turn CSV text into objects
    Out-File: send output to a file
    Out-String: turn output into text
    Out-Null: throw the output away
    Compare-Object: how two lists differ
    Get-Member: what an object can do
    Read-Host: read one line of typed text
    New-Item: make a file or folder
    Remove-Item: delete a file
    Copy-Item: copy a file
    Set-StrictMode: treat small mistakes as errors`),
  operators: list(`
    -eq: is equal to
    -ne: is not equal to
    -gt: is greater than
    -ge: is greater than or equal to
    -lt: is less than
    -le: is less than or equal to
    -and: both must be true
    -or: either will do
    -not: turn true into false
    -match: matches a pattern
    -notmatch: does not match a pattern
    -like: matches a wildcard, such as *.exe
    -notlike: does not match a wildcard
    -contains: the list has this item
    -notcontains: the list does not have this item
    -in: is one of these
    -notin: is not one of these
    -split: cut text into pieces
    -join: put pieces together
    -replace: swap text that matches
    -is: is it this type?
    -as: turn it into this type`),
  types: list(`
    int: a whole number
    string: text
    datetime: a date and time
    pscustomobject: an object with your own properties
    regex: patterns
    ordered: a hashtable that keeps its order
    bool: true or false
    double: a decimal number
    math: rounding and other sums
    convert: Base64, hex and number bases
    char: one letter
    byte: a number from 0 to 255
    array: a list
    hashtable: values looked up by key`),
  members: list(`
    Count: how many items
    Name: its name
    ContainsKey: does it have this key?
    Length: how many letters, or how big
    Keys: every key
    Values: every value
    Trim: take the spaces off both ends
    ToLower: in small letters
    ToUpper: in capitals
    Replace: swap one piece of text for another
    Split: cut the text into pieces
    StartsWith: does it begin with this?
    EndsWith: does it end with this?
    Contains: does it have this in it?
    Substring: part of the text
    IndexOf: where the text first appears, or -1
    Add: put one more in
    GetEnumerator: each key with its value
    ToString: turn it into text`),
  variables: list(`
    true: yes
    false: no
    null: no value
    args: the arguments`)
};
// Only offered on a line that uses the command.
const PARAMETERS = {
  "Sort-Object": list(`
    -Descending: largest first
    -Unique: no repeats
    -Property: what to sort by`),
  "Select-Object": list(`
    -First: only the first few
    -Last: only the last few
    -ExpandProperty: the values themselves
    -Property: which properties to keep
    -Unique: no repeats
    -Skip: leave out the first few`),
  "Get-Content": list(`
    -Raw: one piece of text, not lines
    -Tail: only the last lines`),
  "Get-ChildItem": list(`
    -Recurse: look inside every folder too
    -File: files only
    -Directory: folders only
    -Filter: names that match a wildcard`),
  "Measure-Object": list(`
    -Property: what to measure
    -Sum: add them up
    -Average: the average
    -Maximum: the largest
    -Minimum: the smallest`),
  "Import-Csv": list("-Delimiter: what is between the columns"),
  "ConvertTo-Json": list(`
    -Depth: how many levels to include
    -Compress: all on one line`),
  "Get-Date": list("-Format: how to write the date"),
  "Select-String": list(`
    -Pattern: what to look for
    -AllMatches: every match on a line`),
  "Get-WinEvent": list("-FilterHashtable: which events to read"),
  "New-TimeSpan": list(`
    -Start: the earlier date
    -End: the later date`)
};
export const WORDS = { python: PYTHON, bash: BASH, powershell: POWERSHELL, pythonMembers: PYTHON_MEMBERS, pythonModules: PYTHON_MODULES, parameters: PARAMETERS };

/* ---------- where the cursor is ---------- */
// "code", "comment" or "text". `variables` is true in text that fills in
// variables, such as "Hello $name" in Bash and PowerShell.
export function placeAt(lang, text, at) {
  const stack = [{ kind: "code", depth: 0 }]; // code and strings, each inside the last
  for (let i = 0; i < at; i += 1) {
    const top = stack.at(-1); const c = text[i]; const next = text[i + 1];
    if (top.kind === "code") {
      if (lang === "powershell" && c === "<" && next === "#") { const end = text.indexOf("#>", i + 2); if (end < 0 || end + 2 > at) return { kind: "comment" }; i = end + 1; continue; }
      if (c === "#" && (lang === "python" || i === 0 || /[\s;&|(){]/.test(text[i - 1]))) { const end = text.indexOf("\n", i); if (end < 0 || end >= at) return { kind: "comment" }; i = end; continue; }
      if (c === "\\" && lang === "bash") { i += 1; continue; }
      if (c === '"' || c === "'") {
        const here = lang === "powershell" && text[i - 1] === "@" && next === "\n"; const three = lang === "python" && text.startsWith(c.repeat(3), i);
        const prefix = lang === "python" ? /(?:^|[^\w])([rbfu]{1,2})$/i.exec(text.slice(Math.max(0, i - 3), i))?.[1] ?? "" : "";
        stack.push({ kind: "text", end: here ? `\n${c}@` : three ? c.repeat(3) : c, long: here || three || lang !== "python", raw: c === "'" && lang !== "python", fills: lang === "python" ? /f/i.test(prefix) : c === '"' });
        if (three) i += 2; continue;
      }
      if ("([{".includes(c)) top.depth += 1;
      else if (")]}".includes(c)) { if (top.depth === 0 && stack.length > 1) stack.pop(); else top.depth = Math.max(0, top.depth - 1); }
      continue;
    }
    if (text.startsWith(top.end, i)) { if (lang === "powershell" && next === c && top.end.length === 1) { i += 1; continue; } i += top.end.length - 1; stack.pop(); continue; }
    if (c === "\n" && !top.long) { stack.pop(); continue; } // it was never closed
    if (!top.raw && c === (lang === "powershell" ? "`" : "\\")) { i += 1; continue; }
    if (!top.fills) continue;
    if (lang === "python") { if (c === "{") { if (next === "{") i += 1; else stack.push({ kind: "code", depth: 0 }); } }
    else if (c === "$" && next === "(") { stack.push({ kind: "code", depth: 0 }); i += 1; }
  }
  const { kind, fills } = stack.at(-1);
  return { kind, variables: kind === "text" && lang !== "python" && Boolean(fills) };
}

/* ---------- the names in the player's script ---------- */
const MINE = "in your script";
// The code without its strings and comments, and without the word being typed.
const bare = (lang, text, from, to) => `${text.slice(0, from)} ${text.slice(to)}`.replace(lang === "python" ? /("""|''')[\s\S]*?\1|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#.*/g : /'[^'\n]*'|(?:^|\s)#.*/gm, " ");
const names = (code, pattern, note = MINE) => [...new Set([...code.matchAll(pattern)].flatMap((m) => m.slice(1).filter(Boolean)))].map((word) => ({ word, note }));

// What kind of thing a Python name holds, going by how it was last set.
const KINDS = [
  ["[]", /^(\[|list\(|sorted\()|\.(split|splitlines|readlines|findall)\([^()]*\)$/], ["set()", /^(set\(|\{[^:}]+\}?$)/], ["{}", /^(\{|dict\(|Counter\(|collections\.(Counter|defaultdict)\()/],
  ["open('f')", /^open\([^()]*\)$/], ["re.search('a', 'a')", /^re\.(search|match|fullmatch)\(/], ["b''", /^(b["']|bytes)/], ["''", /^(f?["']|input\(|str\()|\.(strip|rstrip|lstrip|lower|upper|replace|read|join)\([^()]*\)$/]
];
const kindOf = (code, name) => {
  const set = [...code.matchAll(new RegExp(`^[ \\t]*${name}\\s*=\\s*(.+?)\\s*$`, "gm"))].at(-1)?.[1];
  if (set) return KINDS.find(([, pattern]) => pattern.test(set))?.[0];
  if (new RegExp(`\\bopen\\(.*\\bas\\s+${name}\\b`).test(code)) return "open('f')";
  return new RegExp(`\\bfor\\s+${name}\\s+in\\s+.*DictReader`).test(code) ? "{}" : undefined;
};

/* ---------- choosing what to offer ---------- */
const LIMIT = 6;
const pools = {
  python(line, word, code, text) {
    const before = line.slice(0, line.length - word.length);
    if (/^\s*(from|import)\s+(\w+\s*,\s*)*$/.test(before)) return [PYTHON.modules];
    const from = /^\s*from\s+(\w+)\s+import\s+(\w+\s*,\s*)*$/.exec(before); if (from) return [PYTHON_MODULES[from[1]] ?? []];
    if (/\b(def|class|for|as|global)\s+$/.test(before)) return []; // a name of the player's own
    if (before.endsWith(".")) {
      const owner = /(\w+)\.$/.exec(before)?.[1]; if (/^\d+$/.test(owner)) return [];
      if (PYTHON_MODULES[owner] && new RegExp(`\\bimport\\b.*\\b${owner}\\b`).test(text)) return [PYTHON_MODULES[owner]];
      const kind = /["']\.$/.test(before) ? "''" : kindOf(text, owner);
      return [kind ? PYTHON_MEMBERS[kind] : [], owner === "self" ? names(code, /\bself\.(\w{2,})/g) : [], kind ? [] : Object.values(PYTHON_MEMBERS).flat()];
    }
    const functions = names(code, /\bdef\s+(\w+)/g, "your function"); const known = new Set([...PYTHON.keywords, ...PYTHON.words].map((w) => w.word));
    return [functions, names(code, /(?<![.\w])([A-Za-z_]\w{2,})/g).filter((n) => !known.has(n.word)), PYTHON.words, PYTHON.keywords];
  },
  bash(line, word, code) {
    const before = line.slice(0, line.length - word.length);
    if (/\$\{?[#!]?$/.test(before)) return [names(code, /(?:^|[\s;(])(?:local\s+|declare\s+(?:-\w+\s+)*|export\s+|readonly\s+)?([A-Za-z_]\w+)\+?=|\bfor\s+([A-Za-z_]\w+)\s+in\b/gm), names(code, /\bread\s+((?:-\w+\s+)*[\w ]+)/g).flatMap((n) => n.word.split(/\s+/).filter((w) => /^[A-Za-z_]\w+$/.test(w)).map((w) => ({ word: w, note: MINE })))];
    if (!/(^|[|;&({!`]|\b(if|then|else|elif|do|while|until|time|sudo)\s)\s*$/.test(before)) return []; // only where a command goes
    return [names(code, /^\s*(?:function\s+)?([\w-]+)\s*\(\)/gm, "your function"), BASH.words, BASH.keywords];
  },
  powershell(line, word, code) {
    const before = line.slice(0, line.length - word.length);
    if (/\$\{?$/.test(before)) return [names(code, /\$([A-Za-z]\w+)\b(?!:)/g).filter((n) => !/^(true|false|null|args)$/i.test(n.word)), POWERSHELL.variables];
    if (/\[$/.test(before)) return [POWERSHELL.types];
    if (word.startsWith("-")) { if (!/\s$/.test(before) && !/[)\]"']$/.test(before)) return []; const command = /([A-Z][a-z]+-[A-Z]\w+)[^|;{}]*$/.exec(before)?.[1]; return [PARAMETERS[command] ?? [], word === "-" ? [] : POWERSHELL.operators]; }
    if (/::$/.test(before)) return [];
    if (before.endsWith(".")) return /\d\.$/.test(before) ? [] : [names(code, /\$\w+\.([A-Za-z]\w+)\b(?!\()/g).filter((n) => !POWERSHELL.members.some((m) => m.word.toLowerCase() === n.word.toLowerCase())), POWERSHELL.members];
    return [names(code, /\bfunction\s+([\w-]+)/gi, "your function"), POWERSHELL.words, POWERSHELL.keywords];
  }
};

// What to offer at `at`: { from, word, items: [{ word, note }] }, or null.
// `all` is for when the player asks: any length of word will do.
export function suggest(lang, text, at, { all = false } = {}) {
  if (/\w/.test(text[at] ?? "")) return null; // in the middle of a word
  const line = text.slice(text.lastIndexOf("\n", at - 1) + 1, at);
  const word = (lang === "powershell" ? /(?:(?<=[\s)\]"'(]|^)-)?[A-Za-z_][\w-]*$|(?<=\s)-$/ : /[A-Za-z_][\w]*$/).exec(line)?.[0] ?? "";
  const from = at - word.length; const mark = text[from - 1] ?? "";
  const few = /[.$[{]/.test(mark) || word.startsWith("-") || (lang === "python" && /^\s*(from|import)\s/.test(line)); // a short list to choose from
  if (!all && word.length < (few ? 1 : 2)) return null;
  if (/\d/.test(mark) || (!word && !all)) return null;
  const place = placeAt(lang, text, at);
  if (place.kind === "comment" || (place.kind === "text" && !(place.variables && /[${]/.test(mark)))) return null;
  const typed = word.toLowerCase(); const pool = pools[lang](line, word, bare(lang, text, from, at), text); const seen = new Set();
  const every = pool.flat().filter((item) => !seen.has(item.word) && seen.add(item.word));
  if (!all && every.some((item) => item.word === word)) return null; // already a whole word
  const starts = every.filter((item) => item.word !== word && item.word.toLowerCase().startsWith(typed));
  // "content" finds Get-Content
  const inside = lang === "powershell" && typed.length > 2 ? every.filter((item) => !starts.includes(item) && item.word.toLowerCase().includes(`-${typed}`)) : [];
  const items = [...starts.filter((item) => item.word.startsWith(word)), ...starts.filter((item) => !item.word.startsWith(word)), ...inside].slice(0, LIMIT);
  return items.length ? { from, word, items } : null;
}
