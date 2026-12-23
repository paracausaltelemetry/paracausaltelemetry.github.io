# A ${ } that makes no sense: Bash drops that command, says so, and carries on.
x=v; y=5; list=(1 2 3); declare -A map=([a]=1 ["}"]=2); brace='a}c'
{ echo before; echo ${a b}; echo after; } 2>&1
echo "next $?"
{ echo "one ${a b} two"; } 2>&1
{ echo one${}two; } 2>&1
{ z=pre${x!}post; } 2>&1
{ echo ${x:-1} ${x:} ${1a}; } 2>&1
{ echo ${#x:1}; } 2>&1
{ echo $(( ${a b} + 1 )); } 2>&1
{ for i in 1 2; do echo $i ${a b}; done; } 2>&1
{ [[ ${a b} == x ]] || echo no; } 2>&1
{ z=$(echo ${a b}); echo "got [$z]"; } 2>&1
{ (echo ${a b}; echo same); echo "after a subshell"; } 2>&1
{ echo ${list[0}; } 2>&1
{ echo "first: ${list[0}"; } 2>&1
{ echo "${#list[@}"; } 2>&1
show() { echo in; echo ${a b}; echo out; }
{ show; echo not reached; } 2>&1
if false; then echo ${a b}; fi
echo "never filled in: $?"
{ cat <<END
hi ${a b} there
END
} 2>&1
{ cat <<END
hi ${x
there
END
} 2>&1
# The first } ends it, unless it is in quotes or belongs to another ${ }.
echo ${x:-{a}} "${z:-{}}" "${x:-{}}"
echo "${brace%%"}"*} ${brace%%'}'*} ${brace/\}/_}"
echo "${map["}"]} ${map[a]} ${list[${#list[@]}-1]} ${list[x+1]}"
echo "${z:-'$y'}" "${z:-"a b"}" ${z:-'c d'} "${z:-'}'}"
set -- p q; echo ${#-1} ${##} "${x::1}" "[${x:1:}]"
