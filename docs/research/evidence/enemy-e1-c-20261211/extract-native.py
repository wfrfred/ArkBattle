"""Targeted branch witnesses only: impact-machine damage-backed movement & Sami wave-release."""
import json,sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
n=Native(g)
def write(name,rows):
 (out/name).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
def type_data(name,include_methods=True):
 t=next(t for t in n.types if n.typename(t['index'])==name)
 row=dict(t,fullname=n.typename(t['index']),fields=n.fields(t['index']))
 if include_methods:row['methods']=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])]
 return [row]
def fragments(ranges):
 result=[]
 for a,end in ranges:
  while a<end:
   d=n.disassemble_at(a,end-a);result.append(d);a=int(d['end'],16)
 return result
write('move-native.json',[n.disassemble(i) for i in [79660,79661,79662,79663,103711]])
write('move-type.json',type_data('Torappu.Battle.TakeDamageMoveBackEnemy'))
write('modifier-type.json',type_data('Torappu.Battle.Modifier',False))
write('move-fragments.json',fragments([(0x180b2e250,0x180b2e510),(0x180b2e800,0x180b2ec30)]))
write('wave-type.json',type_data('Torappu.Battle.Scheduler',False))
write('wave-and-fp-native.json',[n.disassemble(i) for i in [74179,74442,103684,228741,228742]])
write('wave-and-fp-fragments.json',fragments([(0x1812716fd,0x181271a10),(0x186a5bdc2,0x186a5bf70)]))
