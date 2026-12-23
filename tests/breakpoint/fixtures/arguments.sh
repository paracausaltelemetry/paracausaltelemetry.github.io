# What each tool says when it is not given enough, and copying folders.
said() { "$@" 2>&1 < /dev/null | head -1; }
printf 'b 2\na 1\n' > f
for tool in basename dirname expr seq sleep mkdir rm touch chmod cp mv tr; do said $tool; done
said chmod 644
said cp f
said mv f
said tr a
said join f
said comm f
said diff f
said sleep x
said expr 1 + 2
said expr f nosuch
said sort -k f
said find -name
said rm -f
tr -d 1 < f
mkdir -p one/two
echo hi > one/two/note.txt
said cp one three
cp -r one three
cat three/two/note.txt
cp -r one three
find three | sort
source 2>/dev/null || echo "source: $?"
