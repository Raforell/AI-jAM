#!/bin/bash
# lazy playstyles against key stages. usage: tools/qa/matrix.sh
S=/tmp/claude-0/s/320383684667/scratchpad/qa
printf '%s\n' "statue warrior 11 11" "mash warrior 0 2" "mash warrior 6 7" "mash butcher 11 11" "statue warrior 5 5" "mash warrior 9 10" | xargs -P 4 -I{} sh -c 'timeout 75 node tools/qa/styles.mjs {} 2>&1' | python3 -c "
import sys,json
for l in sys.stdin:
    try: x=json.loads(l)
    except: print(l.strip()[:200]); continue
    print(f\"{x['style']:7}{x['diff']:8} st{x['st']+1:<3} {x['secs']}s deaths {x['deaths']} taken {x['taken']} minhp {x['minhp']} parry% {x['parryUp']} {x['state']} left {x['left']}\")"
