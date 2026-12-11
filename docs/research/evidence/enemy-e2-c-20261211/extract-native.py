import json,sys,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
n=Native(g)
def write(name, rows):
 # Generic/shared native callees can carry thousands of unrelated method aliases.
 # Keep exact instruction/target and fingerprint the full alias list if oversized.
 for row in rows:
  for ins in row.get('instructions',[]):
   aliases=ins.get('methods',[])
   if len(aliases)>100:
    ins['methodsOmitted']={'count':len(aliases),'sha256':hashlib.sha256(json.dumps(aliases,ensure_ascii=False).encode()).hexdigest()}
    del ins['methods']
 (out/name).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
types=[]
for name in ['Torappu.Battle.Action.Nodes/ChangeMotionMode','Torappu.MotionMode','Torappu.Battle.SharedRandomTileGlobalBuff']:
 t=next(t for t in n.types if n.typename(t['index'])==name);types.append(dict(t,fullname=n.typename(t['index']),fields=n.fields(t['index']),methods=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])]))
write('native-types.json', types)
write('native-methods.json',[n.disassemble(i) for i in [103906,68999,69000,69001]])

write('native-tail.json',[n.disassemble_at(a,b-a) for a,b in [(0x1807943f0,0x18079445e)]])
