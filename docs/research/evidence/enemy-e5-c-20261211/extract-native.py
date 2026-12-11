import json,sys,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
n=Native(g)
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def write(name,rows):
 for row in rows:
  for ins in row.get('instructions',[]):
   aliases=ins.get('methods',[])
   if len(aliases)>100:
    ins['methodsOmitted']={'count':len(aliases),'sha256':hashlib.sha256(json.dumps(aliases,ensure_ascii=False).encode()).hexdigest()};del ins['methods']
 (out/name).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
# Need output-vs-applied lifesteal basis and death inclusion: direct branches only.
# Select by current method names (same client fingerprint; no historical indexes).
selectors={101043:'Torappu.Battle.Action.Nodes/HealViaDamage.Execute',101613:'Torappu.Battle.Action.Nodes/RandomAction.Execute',103057:'Torappu.Battle.Action.Nodes/FilterDeathReason.Execute'}
methods=[n.method(i) for i in selectors]
assert all(m['fullname']==selectors[m['index']] for m in methods)
print([(m['index'],m['fullname']) for m in methods],flush=True)
write('native-methods.json',[n.disassemble(m['index']) for m in methods])
types={m['declaringType'] for m in methods}
write('native-types.json',[dict(n.types[t],fullname=n.typename(t),fields=n.fields(t)) for t in sorted(types)])

write('native-random-tail.json',[n.disassemble_at(0x1811c20a0,0x1811c2190-0x1811c20a0)])
write("native-random-check.json",[n.disassemble_at(0x1811c2156,0x40)])
