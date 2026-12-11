import json,sys,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
n=Native(g)
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def write(name, rows):
 for row in rows:
  for ins in row.get('instructions',[]):
   aliases=ins.get('methods',[])
   if len(aliases)>100:
    ins['methodsOmitted']={'count':len(aliases),'sha256':hashlib.sha256(json.dumps(aliases,ensure_ascii=False).encode()).hexdigest()}
    del ins['methods']
 (out/name).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
types=[]
for idx in (10998,10999,11000,11001):
 t=n.types[idx]
 types.append(dict(t,fullname=n.typename(t['index']),fields=n.fields(t['index']),methods=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])]))
write('native-types.json',types)
write('native-methods.json',[n.disassemble(i) for i in [73194,73205,73223,73230,73240]])
fragments=[]
for a,end in [(0x18094ffd2,0x18095013f),(0x18094f0b0,0x18094f244)]:
 while a<end:
  d=n.disassemble_at(a,end-a);fragments.append(d);a=int(d['end'],16)
write('native-tail.json',fragments)
