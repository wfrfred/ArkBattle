"""Distinguish Bird's absence of a Combat capability from a serialized block-free buff."""
import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
n=Native(g)
target=next(t for t in n.types if n.typename(t['index'])=='Torappu.Battle.Enemy')
methods=[n.method(i) for i in range(target['methodStart'],target['methodStart']+target['methodCount'])]
sel=[m for m in methods if m['fullname'].rsplit('.',1)[-1] in ('get_hasCombat','CheckBlockableWithoutCheckRange')]
parts=[]
for m in sel:
 d=n.disassemble(m['index']);parts.append(d);print(m['fullname'],m['slot'],d['address'],d['end'],flush=True)
 # ordinary branch exactly through end, from .pdata boundary where present
 a=int(d['end'],16);start=int(d['address'],16)
 # separate method boundaries using known current-address next method
 end=min(x['address'] for x in methods if x['address']>start)
 while a<end:
  p=n.disassemble_at(a,end-a);parts.append(p);a=int(p['end'],16)
base_methods=[n.method(i) for i in n.address_methods.get(0x180b4e2c0,[])]
for m in base_methods:print(m['fullname'],flush=True)
base_body=n.disassemble(base_methods[0]['index']) if base_methods else None
fields=[]
for t in n.types:
 name=n.typename(t['index'])
 if name in ('Torappu.Battle.Unit','Torappu.Battle.UnitMode'):
  fields.append({'fullname':name,'selectedFields':[f for f in n.fields(t['index']) if f['offset'] in (0x210,0x38) and not f['static']]})
output={'provenance':n.provenance(),'result':parts,'baseCallAliases':base_methods,'baseCombatBody':base_body,'fields':fields}
Path(sys.argv[1]).write_text(json.dumps(output,indent=2))
