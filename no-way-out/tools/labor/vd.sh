# vd.sh <kapitel,kapitel> <türen offen 0|1> <ms> <seed>
S=/tmp/claude-0/s/097438880698/scratchpad; node -e "
const fs=require('fs');const js=fs.readFileSync('$S/vdiff.js','utf8').replace('SEED','$4').replace('DOORS','$2').replace('LIMIT','$3');const p={};for(const c of '$1'.split(','))p[c]=[{js,n:1,shot:false}];fs.writeFileSync('$S/vd_$1_$2.json',JSON.stringify(p))"
W=320 H=180 timeout 240 node $S/shot.mjs vd "$(cat $S/vd_$1_$2.json)" > $S/vd_$1_$2.txt 2>&1
