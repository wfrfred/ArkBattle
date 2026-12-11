import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
n=Native(g)
rows=[]
for i in [79121,79144,78794,66693,66947,79909]:
 r=n.disassemble(i);print(i,r['method']['fullname'],r['address'],r['decodedEnd'],flush=True);rows.append(r)
for address in [0x180b0087e,0x180b04ffd,0x180ae9d67]:
 r=n.disassemble_at(address,0x160 if address==0x180ae9d67 else 0x100);rows.append(r)
for row in rows:
 for ins in row.get('instructions',[]):
  a=ins.get('methods',[])
  if len(a)>100:
   import hashlib
   ins['methodsOmitted']={'count':len(a),'sha256':hashlib.sha256(json.dumps(a,ensure_ascii=False).encode()).hexdigest()}
   del ins['methods']
Path(sys.argv[1]).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
