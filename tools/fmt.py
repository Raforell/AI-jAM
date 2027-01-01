import sys,json
for l in sys.stdin:
    if l.startswith('{'):
        x=json.loads(l);print(f"{x['stage']}:{x['secs']}s d{x['deaths']} tk{x['taken']} p{x['parry']} min{x['minhp']} r{x['rank']}",end=' | ')
    else:print('\n'+l.strip())
