#!/bin/bash
g() { local OPTIND=1 o; while getopts ":ab:c" o "$@"; do case $o in b) echo "b=$OPTARG";; :) echo "need $OPTARG";; \?) echo "bad $OPTARG";; *) echo "$o";; esac; done; shift $((OPTIND-1)); echo "rest:$*"; }
g -ac -b x y; g -abfoo z; g -b; g -x -- -a
declare -A q=([host]=web01 [port]=22); show() { local -n m=$1; local k; for k in $(printf '%s\n' "${!m[@]}" | sort); do echo "$k:${m[$k]}"; done; m[new]=1; }; show q; echo "${#q[@]}"
i=1; z=(a b c d); unset "z[$i]"; echo "${z[@]}"; unset 'z[-1]'; echo "${z[@]} ${#z[@]}"
false | true; echo "${PIPESTATUS[0]} ${PIPESTATUS[1]}"
queue=(1 2 3); queue=("${queue[@]:1}"); echo "${queue[@]}"
log() { local lvl=$1; shift; printf '[%s] %s\n' "$lvl" "$*" >&2; }; log INFO hi there 2>&1
die() { echo "error: $1" >&2; exit "${2:-1}"; }; ( die bad 7 ) 2>&1; echo $?
max() { local m=$1 n; for n in "$@"; do ((n > m)) && m=$n; done; echo "$m"; }; max 3 9 2
while IFS='=' read -r k v; do [[ $k == \#* || -z $k ]] && continue; echo "$k->$v"; done <<'EOF'
# c
a=1

b=x=y
EOF
gcd() { (( $2 == 0 )) && echo "$1" || gcd "$2" $(( $1 % $2 )); }; gcd 48 18
s=racecar; r=; for ((i=${#s}-1;i>=0;i--)); do r+=${s:i:1}; done; [[ $s == "$r" ]] && echo pal
printf '%s\n' "${z[@]/#/pre-}"; printf '%08d %o %X %5.2f%%\n' 5 8 255 3.14159
