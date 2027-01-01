#!/bin/bash
# tools/qa/mat.sh "style diff from to [seed] [dyes]" ...   max 3 at a time, raw lines to $Q/$TAG.txt, summary printed
Q=/tmp/claude-0/s/320383684667/scratchpad/qa; F=$Q/${TAG:-matrix}.txt; rm -f $F; printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "timeout ${LIM:-110} node tools/qa/styles.mjs {} >> $F 2>&1"; sort $F | python3 tools/qa/sum.py
