#!/usr/bin/env python3
"""Devour card identity vs membership/timer and canceled damage counting; exact native paths."""
import hashlib,json,sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native

game=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
n=Native(game);out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
names={67362:'Card.get_isInHand',67359:'Card.get_isHiddenByCardState',67357:'Card.get_isHidden',67360:'Card.get_isAvailable',
       67394:'Card.OnRecycle',67396:'Card._UpdateCardBuff',67404:'Card._UpdateCardEffectType',67407:'Card.CheckEffectType',
       67436:'Card.OnTick',100573:'ResetCardRespawnTime.Execute',67390:'Card.ResetRespawnTime',102696:'FilterDamageModifer.Execute',26700:'PeriodicTimer.MarkInvalid',26703:'PeriodicTimer.Update',26704:'PeriodicTimer.Update',26690:'PeriodicTimer.get_isReady',26689:'PeriodicTimer.get_isValid'}
def write(name,rows):
    for r in rows:
        for i in r.get('instructions',[]):
            aliases=i.get('methods',[])
            if len(aliases)>100:
                i['methodsOmitted']={'count':len(aliases),'sha256':hashlib.sha256(json.dumps(aliases,ensure_ascii=False).encode()).hexdigest()}
                del i['methods']
    (out/name).write_text(json.dumps({'provenance':n.provenance(),'result':rows},indent=2)+'\n')
for i,suffix in names.items():
    assert n.method(i)['fullname'].endswith(suffix), n.method(i)
write('native-methods.json',[n.disassemble(i) for i in names])
# Entry-only pdata tails essential for Card modifier fields/Recycle/Reset.
sections=[(0x1807029dd,0x1807031db),(0x1806fe965,0x1806feba6),(0x1807004f2,0x1807005e3)]
write('native-tails.json',[n.disassemble_at(a,b-a) for a,b in sections])
typeNames={'Torappu.Battle.Deck/Card','Torappu.Battle.Deck/Card/State','Torappu.Battle.Deck/Card/CardEffectType',
           'Torappu.Battle.Action.Nodes/ResetCardRespawnTime','Torappu.Battle.Action.Nodes/FilterDamageModifer','Torappu.PeriodicTimer'}
types=[t for t in range(len(n.types)) if n.typename(t) in typeNames]
write('native-types.json',[dict(n.types[t],fullname=n.typename(t),fields=n.fields(t)) for t in types])
