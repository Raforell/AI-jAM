import sys,json
for l in sys.stdin:
    try:x=json.loads(l)
    except Exception:print(l.strip()[:300]);continue
    print(f"{x['style']:10}{x['diff']:8}{x.get('dy','')[:22]:23}st{x['st']+1:<3}{x['secs']:>4}s dead {x['deaths']} taken {x['taken']:>4}/{x.get('maxhp','')} minhp {x['minhp']:<5} parry {x['res'].get('parry',0):>3} up {x['parryUp']:<5}off {x['off']}/{x['hits']} nowarn {x['nowarn']} far {x['far']} {'' if x['secs']<300 else 'TIMEOUT left '+str(x['left'])} {'CLEARED?' if x['deaths']>5 else ''}")
