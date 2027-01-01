#!/bin/bash
# quick look at takes before paying for a full render: 1 frame every 0.5 s. usage: tools/preview.sh gorge throat ...
S=/tmp/claude-0/s/320383684667/scratchpad/tk; for k in "$@"; do python3 -c "
import json;d=json.load(open('$S/$k.json'));d.update(w=640,h=360,step=30);json.dump(d,open('$S/_$k.json','w'))"; done
printf '%s\n' "$@" | xargs -P 3 -I{} node tools/rec.mjs $S/_{}.json $S/p_{}; for k in "$@"; do python3 tools/sheet.py $S/p_$k.png 20 $S/p_$k/*.jpg; done
python3 - "$@" <<'P'
import sys
from PIL import Image
S='/tmp/claude-0/s/320383684667/scratchpad/tk/';I=[Image.open(S+f'p_{k}.png') for k in sys.argv[1:]];C=8;W=C*644
rows=[]
for im in I:
    n=im.width//644
    for a in range(0,n,C): rows.append(im.crop((a*644,0,min(im.width,(a+C)*644),364)))
T=Image.new('RGB',(W,364*len(rows)))
for i,r in enumerate(rows):T.paste(r,(0,i*364))
T.resize((W//2,182*len(rows))).save(S+'prev.png')
P
