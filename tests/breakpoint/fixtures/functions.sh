#!/bin/bash
declare -A seen
seen[a]=1; seen["b c"]=2
for k in "${!seen[@]}"; do echo "$k=${seen[$k]}"; done | sort
echo "${#seen[@]}"; unset 'seen[a]'; [[ -v seen[a] ]] && echo yes || echo no
arr=(one two "three four"); arr+=(five); echo "${#arr[@]} ${arr[2]} ${arr[-1]} ${arr[@]:1:2}"
for i in "${!arr[@]}"; do printf '%d:%s\n' "$i" "${arr[$i]}"; done
unset 'arr[1]'; echo "${arr[@]}" "${!arr[@]}"
s="Hello World"; echo "${s^^} ${s,,} ${s:0:5} ${s: -5} ${s/World/Bash} ${s//o/0} ${#s} ${s#Hello } ${s%World} ${s/#Hello/Bye}"
p=/var/log/auth.log.gz; echo "${p##*/} ${p%/*} ${p%%.*} ${p#*.}"
echo "${undef:-default} ${undef:+set}"; : "${x:=5}"; echo $x
for ((i=0;i<3;i++)); do ((i==1)) && continue; echo -n "$i "; done; echo
n=10; while ((n>7)); do ((n--)); done; echo $n; until [ $n -ge 9 ]; do n=$((n+1)); done; echo $n
fact() { local n=$1; if ((n<=1)); then echo 1; else echo $(( n * $(fact $((n-1))) )); fi; }
fact 6
echo $((2**10)) $((17%5)) $((0xff)) $((5^3)) $((1<<4)) $((~5)) $((3>2?1:0)) $((16#1f)) $((8#17))
printf '%x %05d %-6s| %s\n' 255 42 ab "q"; printf '%s\n' a b c
printf -v out '%02x' 171; echo $out
mapfile -t L < <(printf 'x\ny y\nz\n'); echo "${#L[@]} ${L[1]}"
IFS=, read -r a b c <<< "1,2,3"; echo "$c$b$a"
IFS=. read -ra o <<< "10.0.4.20"; echo "${o[3]} ${#o[@]}"
case "abc" in a*|b*) echo m;; *) echo n;; esac
[[ "ab12" =~ ^([a-z]+)([0-9]+)$ ]] && echo "${BASH_REMATCH[2]} ${BASH_REMATCH[1]}"
cat <<EOF
hi $x $(echo sub)
EOF
cat <<'EOF'
no $x
EOF
swap() { local -n r=$1; r+=(z); }
A=(1 2); swap A; echo "${A[*]}"
bubble() { local a=("$@") i j t; local n=${#a[@]}; for ((i=0;i<n;i++)); do for ((j=0;j<n-i-1;j++)); do if ((a[j]>a[j+1])); then t=${a[j]}; a[j]=${a[j+1]}; a[j+1]=$t; fi; done; done; echo "${a[*]}"; }
bubble 5 3 9 1
stack=(); stack+=(a); stack+=(b); top=${stack[-1]}; unset 'stack[-1]'; echo "$top ${#stack[@]}"
parse() { while (($#)); do case $1 in -h|--host) host=$2; shift 2;; -v) v=1; shift;; --) shift; break;; -*) echo "unknown $1" >&2; return 2;; *) rest+=("$1"); shift;; esac; done; }
rest=(); v=0; parse -h web01 -v f1 f2; echo "$host $v ${rest[*]}"
usage() { local opt OPTIND=1; while getopts ":p:q" opt; do case $opt in p) echo "p=$OPTARG";; q) echo q;; :) echo "need $OPTARG";; \?) echo "bad $OPTARG";; esac; done; shift $((OPTIND-1)); echo "left $*"; }
usage -p 22 -q x y
usage -z
