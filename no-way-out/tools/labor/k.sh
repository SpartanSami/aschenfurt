#!/bin/bash
# k.sh <prefix> – startet shot.mjs mit $S/<prefix>.json im Hintergrund
S=/tmp/claude-0/s/097438880698/scratchpad; cd /home/user/aschenfurt/no-way-out
rm -f tools/out/$1_*; : > $S/$1.log
DEBUG=${DEBUG:-1} W=${W:-640} H=${H:-360} Q=${Q:-high} timeout 500 node $S/shot.mjs $1 "$(cat $S/$1.json)" >> $S/$1.log 2>&1; echo FERTIG >> $S/$1.log
