#!/bin/bash
# full playthrough split in 4 parallel chunks. usage: tools/play_all.sh [diff] [seed]
S=/tmp/claude-0/s/320383684667/scratchpad; for r in "0 2" "3 5" "6 8" "9 11"; do set -- $r $3 $4; timeout 170 node tools/play.mjs $1 $2 ${D:-warrior} ${SD:-7} > $S/p$1${TAG}.txt 2>&1 & done; wait; cat $S/p0$TAG.txt $S/p3$TAG.txt $S/p6$TAG.txt $S/p9$TAG.txt | tee $S/pall$TAG.txt; python3 -c "
import json;r=[json.loads(l) for l in open('$S/pall$TAG.txt') if l.startswith('{')];print('TOTAL min',round(sum(x['secs'] for x in r)/60,1),'deaths',sum(x['deaths'] for x in r),'kills',sum(x['kills'] for x in r))"
