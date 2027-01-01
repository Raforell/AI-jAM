#!/bin/bash
# tools/qa/mat.sh "style diff from to [seed] [dyes]" ...   max 3 at a time, results appended to $Q/matrix.txt
Q=/tmp/claude-0/s/320383684667/scratchpad/qa; printf '%s\n' "$@" | xargs -P 3 -I{} sh -c 'timeout 170 node tools/qa/styles.mjs {} >> '$Q'/matrix.txt 2>&1'
