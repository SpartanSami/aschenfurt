#!/bin/bash
# lauf.sh <modus> <kapitel…>  – Kapitel nacheinander, Protokoll je Kapitel
S=/tmp/claude-0/s/097438880698/scratchpad; cd /home/user/aschenfurt/no-way-out; m=$1; shift
for c in "$@"; do timeout 900 node tools/playtest.mjs $c --$m > $S/lauf_${m}_$c.log 2>&1; echo "$c $(grep -E 'ERGEBNIS' $S/lauf_${m}_$c.log | tail -1) $(grep 'Spielzeit' $S/lauf_${m}_$c.log | tail -1)" >> $S/lauf_$m.txt; done; echo "Reihe fertig: $*" >> $S/lauf_$m.txt
