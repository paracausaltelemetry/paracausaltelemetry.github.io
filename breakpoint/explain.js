// Says in plain words what an error message means. The page loads this the
// first time a script goes wrong. It only ever sees the message and the
// player's own code, so it cannot give a level's answer away.
// Text between backticks is shown as code. `section` is a manual section.

const edits = (a, b) => { // how many slips apart two words are; swapped letters count once
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
export const nearest = (word, known) => {
  let best = null; let score = word.length < 4 ? 2 : 3;
  for (const other of new Set(known)) {
    if (other === word || Math.abs(other.length - word.length) > 2) continue;
    const n = other.toLowerCase() === word.toLowerCase() ? 0.5 : edits(word.toLowerCase(), other.toLowerCase());
    if (n < score) { best = other; score = n; }
  }
  return best;
};
const words = (code) => code.replace(/#.*$/gm, " ").replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, " ").match(/[A-Za-z_][\w-]*/g) || [];

const PYTHON = "print input len range int str float list dict set tuple open sorted sum min max enumerate zip map filter any all abs round reversed isinstance type repr True False None import from return for while if elif else in not and or def class with as try except finally raise break continue pass lambda yield".split(" ");
const BASH = "echo printf read cat grep sed awk sort uniq cut tr wc head tail find xargs test local export exit shift declare mapfile basename dirname mkdir rm cp mv touch chmod ls tee date sha256sum base64 stat if then else elif fi for while do done case esac function return break continue".split(" ");
const POWERSHELL = "Write-Output Write-Host Write-Error Get-Content Set-Content Add-Content Out-File Get-ChildItem Get-Item Test-Path New-Item Remove-Item Where-Object ForEach-Object Select-Object Sort-Object Group-Object Measure-Object Select-String Import-Csv Export-Csv ConvertTo-Csv ConvertFrom-Csv ConvertTo-Json ConvertFrom-Json Get-Date Join-Path Split-Path Get-Process Get-Service Get-WinEvent Get-FileHash New-Object Get-Random Compare-Object Format-Table".split(" ");

const python = [
  [/NameError: name '(\w+)' is not defined/, ([, name], code) => {
    const near = nearest(name, [...words(code), ...PYTHON]);
    return near ? `Python does not know the name \`${name}\`. Did you mean \`${near}\`?` : `Nothing called \`${name}\` exists yet. Check the spelling, or set it on an earlier line. If it is meant to be text, put quotes round it.`;
  }, "python-basics"],
  [/UnboundLocalError: .*'(\w+)'/, ([, name]) => `The function uses \`${name}\` before giving it a value. A name set inside a function belongs to that function, even if one outside has the same name.`, "python-functions"],
  [/'([([{])' was never closed/, ([, open]) => `An opening \`${open}\` has no partner. Add the closing bracket, and count them if there are several on the line.`, "python-basics"],
  [/unterminated (?:triple-quoted )?string/, () => "A piece of text starts with a quote but has no matching quote at the end. Use the same kind of quote at both ends.", "python-strings"],
  [/expected ':'/, () => "This line needs a `:` at the end. Lines that start `if`, `for`, `while`, `def`, `else` and `with` all do.", "python-if"],
  [/Maybe you meant '=='/, () => "One `=` gives a name a value. To ask whether two things are equal, use two: `==`.", "python-if"],
  [/Missing parentheses in call to 'print'/, () => "`print` needs round brackets, like `print(\"hello\")`.", "python-basics"],
  [/expected an indented block/, () => "Python expects the line under a `:` to be indented. Put four spaces at the start of it.", "python-if"],
  [/unexpected indent/, () => "This line starts further right than the one above, for no reason Python can see. Remove the spaces at the start.", "python-if"],
  [/unindent does not match|inconsistent use of tabs/, () => "This line does not line up with any line above it. Use four spaces for each level.", "python-if"],
  [/can only concatenate str \(not "(\w+)"\)/, ([, type]) => `\`+\` cannot join text to ${type === "int" ? "a number" : `a \`${type}\``}. Put the value in an f-string instead, like \`f"total: {value}"\`.`, "python-strings"],
  [/unsupported operand type\(s\) for (\S+): '(\w+)' and '(\w+)'/, ([, op, a, b]) => `\`${op}\` does not work between \`${a}\` and \`${b}\`.${[a, b].includes("str") ? " Text from a file or `input()` needs `int()` round it before you can do sums." : [a, b].includes("NoneType") ? " One side is `None`: a function may have ended without a `return`." : ""}`, "python-basics"],
  [/not supported between instances of '(\w+)' and '(\w+)'/, ([, a, b]) => `Python cannot put \`${a}\` and \`${b}\` in order. Turn both into the same type first${[a, b].includes("str") ? ", such as with `int()`" : ""}.`, "python-if"],
  [/IndexError/, () => "You asked for a position that is not there. Counting starts at 0, so a list of three items has positions 0, 1 and 2. The list may also be empty.", "python-loops"],
  [/KeyError: (.+)/, ([, key]) => `The dictionary has no key \`${key}\`. Check the spelling, test for it with \`in\`, or use \`.get()\`, which gives \`None\` when the key is missing.`, "python-dictionaries"],
  [/invalid literal for int\(\).*: (.+)/, ([, text]) => `\`int()\` was given \`${text}\`, which is not a whole number. Look at what that value holds just before this line.`, "python-input"],
  [/could not convert string to float: (.+)/, ([, text]) => `\`float()\` was given \`${text}\`, which is not a number.`, "python-input"],
  [/ZeroDivisionError/, () => "Something was divided by zero. Check that the number is not 0 first. An empty list is a common reason.", "python-errors"],
  [/FileNotFoundError.*: '(.+)'/, ([, path]) => `There is no file called \`${path}\`. The tabs beside the brief show the exact names.`, "python-files"],
  [/ModuleNotFoundError: No module named '(.+)'/, ([, name]) => `\`${name}\` is not available here. Only parts of Python's own library are, and nothing can be installed.`, "what-runs-here"],
  [/'NoneType' object has no attribute '(\w+)'/, ([, name]) => `The value before \`.${name}\` is \`None\`, which means "nothing". A search may have found no match, or a function may have ended without a \`return\`.`, "python-errors"],
  [/'(\w+)' object has no attribute '(\w+)'/, ([, type, name]) => `A \`${type}\` has nothing called \`${name}\`. Check the spelling, and check that the value is the type you think it is.`, "python-basics"],
  [/'int' object is not iterable/, () => "A loop needs something to go through, and a number is not a list. To count, use `range()`.", "python-loops"],
  [/'(\w+)' object is not iterable/, ([, type]) => `A \`${type}\` cannot be looped over. Check what the value really is.`, "python-loops"],
  [/'(\w+)' object is not callable/, ([, type]) => `You put round brackets after a \`${type}\`, as if it were a function. Use square brackets to pick an item. This also happens when a variable has the same name as a function.`, "python-functions"],
  [/'(\w+)' object is not subscriptable/, ([, type]) => `Square brackets do not work on a \`${type}\`. Check what the value really is.`, "python-basics"],
  [/missing \d+ required (?:positional|keyword-only) argument/, () => "The function was called with too few values. Give it one for each name in its `def` line.", "python-functions"],
  [/takes .* positional arguments? but/, () => "The function was called with the wrong number of values. Compare the call with its `def` line.", "python-functions"],
  [/(not enough|too many) values to unpack/, () => "The number of names on the left of `=` does not match the number of values on the right. Print the right-hand side to see what it holds.", "python-loops"],
  [/EOFError/, () => "`input()` was called, but there was nothing left to read.", "python-input"],
  [/RecursionError/, () => "The function kept calling itself. It needs a case where it stops.", "python-recursion"],
  [/ValueError: .* is not in list/, () => "The list does not hold that value. Test for it with `in` first.", "python-loops"],
  [/SyntaxError/, () => "Python could not read this line. Look for a missing bracket, quote, comma or `:`, here or on the line above.", "reading-errors"]
];

// Which block was left open: the opening words still waiting for their end.
const openBlock = (code) => {
  const ends = { if: "fi", for: "done", while: "done", until: "done", case: "esac" }; const waiting = [];
  for (const [, word] of code.replace(/#.*$/gm, "").replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, "").matchAll(/(?:^|[;&|\n]|\b(?:then|do|else)\b)\s*(if|for|while|until|case|fi|done|esac)\b/g)) {
    if (ends[word]) waiting.push(word); else waiting.pop();
  }
  return waiting.length ? { word: waiting.at(-1), end: ends[waiting.at(-1)] } : null;
};
const bash = [
  [/(\[+)([^\s:[]+): command not found/, ([, open]) => `\`${open}\` needs a space after it, and another before the closing bracket.`, "bash-if"],
  [/line (\d+): (\S+): command not found/, ([, line, name], code) => {
    const text = code.split("\n")[line - 1] || "";
    if (/^[A-Za-z_]\w*$/.test(name) && new RegExp(`(^|\\s)${name}\\s+=`).test(text)) return `Bash read \`${name}\` as a command, because there is a space beside the \`=\`. Write it with no spaces: \`${name}=value\`.`;
    const near = nearest(name, [...BASH, ...[...code.matchAll(/^\s*(?:function\s+)?([\w-]+)\s*\(\)/gm)].map((m) => m[1])]);
    return near ? `Bash knows no command called \`${name}\`. Did you mean \`${near}\`?` : `Bash knows no command called \`${name}\`. The first word on a line is always a command, so check the spelling.`;
  }, "bash-basics"],
  [/unexpected EOF while looking for matching `(.)'/, ([, mark]) => `A \`${mark}\` was opened and never closed. Bash read on to the end of the script looking for it.`, "bash-quoting"],
  [/unexpected end of file/, (_, code) => { const open = openBlock(code); return open ? `The script ended inside \`${open.word}\`. It needs a \`${open.end}\` to finish it.` : "The script ended too soon. Every `if` needs `fi`, every loop needs `done`, and every `{` needs `}`."; }, "bash-if"],
  [/unexpected token `(then|fi|else|elif)'/, ([, token]) => `Bash did not expect \`${token}\` here. Check that the \`if\` line ends with \`; then\`, and that something comes between \`then\` and \`${token === "then" ? "fi" : token}\`.`, "bash-if"],
  [/unexpected token `(do|done)'/, ([, token]) => `Bash did not expect \`${token}\` here. Check that the loop's first line ends with \`; do\`, and that something comes before \`done\`.`, "bash-loops"],
  [/unexpected token `(.+)'/, ([, token]) => `Bash did not expect \`${token}\` here. Look for a missing word or quote just before it.`, "reading-errors"],
  [/integer expression expected/, () => "Tests such as `-eq` and `-gt` only work on whole numbers, and one side was text or nothing. Print the value to see. To compare text, use `=`.", "bash-tests"],
  [/unary operator expected/, () => "One side of the test is empty, so part of it vanished. Put double quotes round the variable: `[ \"$NAME\" = \"x\" ]`.", "bash-tests"],
  [/binary operator expected|\[: too many arguments/, () => "The test has too many words in it. A variable with a space inside was probably split: put double quotes round it.", "bash-tests"],
  [/division by 0/, () => "Something was divided by zero. Check that the number is not 0 first.", "bash-arithmetic"],
  [/operand expected/, () => "The sum is missing a number. A variable in it may be empty.", "bash-arithmetic"],
  [/unbound variable/, () => "`set -u` is on, and this variable was never given a value. Check the spelling, or give it a default with `${NAME:-default}`.", "bash-errors"],
  [/([^:\s][^:]*): No such file or directory/, ([, path]) => `There is no file called \`${path.trim()}\`. Check the spelling and the folder. The tabs beside the brief show the exact names.`, "bash-basics"],
  [/([^:\s][^:]*): Is a directory/, ([, path]) => `\`${path.trim()}\` is a folder, and this command wants a file.`, "bash-basics"],
  [/Permission denied/, () => "The file's permissions do not allow that.", "linux-permissions"]
];

const powershell = [
  [/The term '(.+?)' is not recognized/, ([, name], code) => {
    if (new RegExp(`(^|[\\s;{(])${name.replace(/[^\w-]/g, "\\$&")}\\s*=`, "m").test(code)) return `PowerShell read \`${name}\` as a command. Variables always start with a dollar sign: \`$${name}\`.`;
    const near = nearest(name, [...POWERSHELL, ...[...code.matchAll(/function\s+([\w-]+)/gi)].map((m) => m[1])]);
    return near ? `PowerShell knows no command called \`${name}\`. Did you mean \`${near}\`?` : `PowerShell knows no command called \`${name}\`. Check the spelling. If it is meant to be text, put quotes round it.`;
  }, "ps-basics"],
  [/missing the terminator/, () => "A piece of text starts with a quote but has no matching quote at the end.", "ps-strings"],
  [/Missing '\)'/, (_, code) => (/\b(?:if|while|elseif)\s*\([^)\n]*[^-=!<>+*/]=[^=]/i.test(code) ? "To ask whether two things are equal, use `-eq`. In PowerShell `=` only gives a variable a value." : "An opening `(` has no partner. Add the closing `)`."), "ps-if"],
  [/Missing '\}'/, () => "An opening `{` has no partner. Every block needs a closing `}`.", "ps-if"],
  [/Missing '(.+?)'/, ([, text]) => `PowerShell expected \`${text}\` here.`, "reading-errors"],
  [/Unexpected token '(.*?)'/, ([, token]) => (token === "=" ? "There is nothing after the `=`. Give the variable a value." : `PowerShell did not expect \`${token}\` here. Look for a missing operator, comma or quote just before it.`), "reading-errors"],
  [/null-valued expression/, () => "The variable before the dot is empty. Check its spelling, and that the line that sets it found something.", "ps-errors"],
  [/\[(.+?)\] does not contain a method named '(.+?)'/, ([, type, name]) => `A \`${type.replace(/^System\./, "")}\` has no method called \`${name}\`. Check the spelling, and check that the value is the type you think it is.`, "ps-basics"],
  [/Cannot convert value "(.*?)" to type "System\.(Int32|Int64|Double|Decimal)"/, ([, text]) => `\`${text}\` is not a number, so PowerShell cannot do sums with it. Look at what that value holds just before this line.`, "ps-basics"],
  [/Cannot find path '(?:\/case\/)?(.+?)'/, ([, path]) => `There is no file called \`${path}\`. The tabs beside the brief show the exact names.`, "ps-basics"],
  [/divide by zero/i, () => "Something was divided by zero. Check that the number is not 0 first.", "ps-errors"]
];

const LIMIT = [/ran for too long|too many steps|too much output/i, () => "The script was stopped because it never finished. Look for a loop whose condition never changes.", "reading-errors"];
const DEEP = [/recursed too deeply|call depth overflow/, () => "The function kept calling itself. It needs a case where it stops.", "reading-errors"];
const RULES = { python: [LIMIT, ...python], bash: [LIMIT, DEEP, ...bash], powershell: [LIMIT, DEEP, ...powershell] };

// { text, section }, or null when there is nothing useful to add.
export function explain(lang, stderr, code) {
  // Python puts the message last; Bash carries on, so its first message matters most.
  const lines = stderr.split("\n").filter((l) => l.trim());
  const order = lang === "python" ? lines.reverse() : lines;
  for (const line of order.slice(0, 4)) for (const [pattern, say, section] of RULES[lang] || []) {
    const found = pattern.exec(line);
    if (found) return { text: say(found, code), section };
  }
  return null;
}
export const sections = Object.values(RULES).flat().map(([, , section]) => section);
