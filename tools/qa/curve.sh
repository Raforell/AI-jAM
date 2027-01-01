#!/bin/bash
# difficulty curve with the careful bot of tools/play.mjs. tools/qa/curve.sh <diff> [seed]
Q=/tmp/claude-0/s/320383684667/scratchpad/qa; rm -f $Q/cv-$1-${2:-7}-*; for r in "0 3" "4 7" "8 11"; do set -- $1 ${2:-7} $r; (HUMAN=1 timeout 115 node tools/play.mjs $3 $4 $1 $2 > $Q/cv-$1-$2-$3 2>&1) & done; wait; cat $Q/cv-$1-${2:-7}-* | python3 -c "
import sys,json
r=[]
for l in sys.stdin:
    try:r.append(json.loads(l))
    except Exception:print(l.strip()[:200])
r.sort(key=lambda x:x['stage']);print('$1',sum(x['secs'] for x in r),'s deaths',sum(x['deaths'] for x in r));print(' '.join(f\"{x['stage']+1}:{x['secs']}s/{x['taken']}/{x['deaths']}d\" for x in r))"
