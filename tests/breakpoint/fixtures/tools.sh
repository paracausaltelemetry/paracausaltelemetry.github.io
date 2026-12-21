#!/bin/bash
set -u
echo aGVsbG8= | base64 -d; echo; echo -n hi | base64; printf 'hello' | xxd -p; echo 68656c6c6f | xxd -r -p; echo
echo uryyb | tr 'a-z' 'n-za-m'; echo abc | fold -w1 | paste -sd,
printf '%d\n' "'A"; printf '%b' 'a\tb\n'
echo $'a\tb'; echo {1..4} {a..c}; echo {01..03}; seq 1 2 7 | tr '\n' ' '; echo
trap 'echo bye' EXIT
f() { return 3; }; f; echo $?; f || echo failed; ! f && echo neg
( x=1; exit 4 ); echo $?
x=$(false); echo $?
true | false | true; echo "${PIPESTATUS[@]}"
sha256sum <<< abc | cut -d' ' -f1; printf abc | md5sum | cut -c1-8
printf 'b 2\na 10\n' | sort -k2 -n | awk '{s+=$2} END{print s, NR}'
echo "http://evil.example/x" | sed -E 's#http#hxxp#; s/\./[.]/g'
printf 'one\ntwo\n' | while read -r l; do echo "<$l>"; done
diff <(printf 'a\nb\n') <(printf 'a\nc\n') | grep '^[<>]'
readonly R=5; echo $R
tac <<< $'1\n2'; nl <<< $'a\nb'; echo 'a:b' | tr ':' '\n' | head -1
echo hello | od -An -tx1; echo "x1y2" | tr -d 'a-z'; echo aabb | tr -s a; wc -c <<< abc; expr 2 + 3; basename /a/b.c .c; dirname /a/b
h=2a27; o=; for ((i=0;i<${#h};i+=2)); do o+="$(( 16#${h:i:2} ^ 66 )) "; done; echo "$o"
printf "\\x$(printf %x 104)\n"
for c in 104 105; do printf "\\$(printf '%03o' $c)"; done; echo
v=abc; echo "${v:1:1}" "${v: -1}"; w=v; echo "${!w}"
echo "$(( RANDOM >= 0 ))"; local_test() { local x=2; echo $x; }; local_test
