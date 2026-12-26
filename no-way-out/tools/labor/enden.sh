#!/bin/bash
S=/tmp/claude-0/s/097438880698/scratchpad; cd /home/user/aschenfurt/no-way-out
for e in hope ilyas sami call; do NOSNAP=1 CHOICE=$e timeout 600 node tools/playtest.mjs ch5 --god > $S/ende_$e.log 2>&1; echo "Ende $e: $(grep ERGEBNIS $S/ende_$e.log) $(grep 'Ausgang' $S/ende_$e.log | cut -c40-90)" >> $S/enden.txt; done; echo fertig >> $S/enden.txt
