#!/bin/bash
echo "sudo:x:27:ana,ben" | awk -F: '{ n = split($4, names, ","); for (i = 1; i <= n; i++) print i, names[i] }'
echo "a b c d" | awk '{ for (i = NF; i > 0; i--) printf "%s ", $i; print "" }'
echo 5 | awk '{ for (i = 0; ; i++) { if (i == 1) continue; if (i > 3) break; print "turn", i } }'
echo 3 | awk '{ i = $1; for (; i > 0;) { print i; i-- } }'
echo 1 | awk '{ while (n++ < 4); print n
  for (i = 0; i < 2; i++)
    for (j = 0; j < 2; j++) print i, j
}'
# Mentioning an element makes it; "in" does not.
printf 'a 1\nb 2\n' > hosts.txt
printf 'name,n\na,5\nc,6\nb,7\n' > rows.csv
awk 'NR == FNR { h[$1]; next } ($1 in h) { print $1, $2 + x }' hosts.txt FS=, x=10 rows.csv
echo "a b" | awk '{ h[$1]; print ("a" in h), ("b" in h), length(h) }'
