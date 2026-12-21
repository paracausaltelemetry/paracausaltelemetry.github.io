for x in 08 1; do echo $((x+1)); done; echo "same line"
echo "next $?"
f() {
  echo $((08))
  echo in
}
f
echo "after $?"
((08)); echo "cmd $?"
if ((09)); then echo y; else echo n; fi
[[ 08 -gt 1 ]]; echo "t $?"
(echo $((08)); echo sub); echo "s $?"
y=$(echo $((08)); echo in); echo "y=$y"
x=5
x=$((08))
echo "x=$x"
