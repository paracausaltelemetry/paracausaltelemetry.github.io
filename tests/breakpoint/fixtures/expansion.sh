#!/bin/bash
a=(x "y z"); b=(${a[@]+"${a[@]}"}); echo "${#b[@]}"; c=(); d=(${c[@]+"${c[@]}"}); echo "${#d[@]}"
e=("${a[@]}" "last one"); echo "${#e[@]} ${e[-1]}"; e+=(1 2); echo "${e[*]: -2}"; echo "${!e[@]}"
f() { while getopts "a:" o; do echo "$o"; done; shift $((OPTIND - 1)); echo "$# $*"; }; f plain -a
OPTIND=1; f -a 1 -- x
declare -A m; m[a b]=1; m["c"]=2; for k in "${!m[@]}"; do echo "$k=${m[$k]}"; done | sort; unset 'm[c]'; echo "${#m[@]}"; [[ -v m[c] ]] || echo gone
t='a${k:1:2}b'; re='\$\{k:([0-9]+):([0-9]+)\}'; k=hello; [[ $t =~ $re ]] && echo "${k:BASH_REMATCH[1]:BASH_REMATCH[2]} ${t/"${BASH_REMATCH[0]}"/_}"
IFS=, read -ra parts <<< "a,b c,d"; echo "${#parts[@]} ${parts[1]}"; mapfile -t rows < <(printf '1\n2 3\n'); echo "${rows[1]}"
printf -v pad '%03d' 7; echo "$pad"; x=10; ((x += 5, x *= 2)); echo $x; echo $((16#ff)) $((2 ** 10)) $((7 / 2)) $((-7 % 3)); until ((x < 20)); do ((x -= 7)); done; echo $x
for ((i=0, j=5; i<j; i++, j--)); do :; done; echo "$i$j"; s=" pad "; s=${s# }; echo "[${s% }]"; [[ abc == a?c && ! abc < abb ]] && echo ok; select_=1; echo ${select_:+yes} ${nope:-no}
