declare -A sent
key="FS-01 203.0.113.50"
sent[$key]=90000000
sent["$key"]=$(( ${sent["$key"]:-0} + 85000000 ))
echo "$(( sent[$key] / 1000000 ))"
(( sent[$key] > 100 )) && echo big
other="a  b"
sent[$other]=3
echo "${sent[a  b]} $(( sent[$other] * 2 ))"
