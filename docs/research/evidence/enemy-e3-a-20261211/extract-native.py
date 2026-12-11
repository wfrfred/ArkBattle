import json,sys,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
n=Native(Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights')
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def write(name,rows):
 for row in rows:
  for ins in row.get('instructions',[]):
   aliases=ins.get('methods',[])
   if len(aliases)>100:
    ins['methodsOmitted']={'count':len(aliases),'sha256':hashlib.sha256(json.dumps(aliases,ensure_ascii=False).encode()).hexdigest()}; del ins['methods']
 (out/name).write_text(json.dumps(dict(provenance=n.provenance(),result=rows),indent=2))
types=[]
for name in ['Torappu.Battle.Action.Nodes/AssignAmmoSkillRemainingCountToBB','Torappu.Battle.Action.Nodes/AmmoSkillCountModifier','Torappu.Battle.Abilities.AbilityEventCounter','Torappu.Battle.CastSkillWithLimitTimes']:
 t=next(t for t in n.types if n.typename(t['index'])==name);types.append(dict(t,fullname=n.typename(t['index']),fields=n.fields(t['index']),methods=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])]))
write('native-types.json',types)
write('native-methods.json',[n.disassemble(i) for i in [99368,102101,97533,75096,75071,75068]])
write('native-tail.json',[n.disassemble_at(a,b-a) for a,b in [(0x1811dc41d,0x1811dc7e0),(0x1810637d3,0x1810638d0),(0x1809e359c,0x1809e3660),(0x1809e2e04,0x1809e2f20),(0x1809e35db,0x1809e3626),(0x1809e2e43,0x1809e2edc),(0x181063885,0x1810638a3),(0x1809e3609,0x1809e3626),(0x1809e2eca,0x1809e2edc)]])
