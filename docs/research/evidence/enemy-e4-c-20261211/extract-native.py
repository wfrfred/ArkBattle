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

# This selector is scoped to the current version; re-locate after client updates.
t=n.types[13456]
assert n.typename(t['index'])=='Torappu.Battle.Abilities.LrwzrdRangedAttack'
write('native-types.json',[dict(t,fullname=n.typename(t['index']),fields=n.fields(t['index']),methods=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])])])
assert n.method(93621)['fullname']=='Torappu.Battle.Abilities.LrwzrdRangedAttack.DoCastOnTargets'
write('native-methods.json',[n.disassemble(93621)])
write('native-tail.json',[n.disassemble_at(0x180f7d292,0x180f7d951-0x180f7d292)])
