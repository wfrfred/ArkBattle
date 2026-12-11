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
# Damage transfer delta and exact source position facing; nearest-tile blink branch.
selectors={100394:'Torappu.Battle.Action.Nodes/DamageScale.Execute',100315:'Torappu.Battle.Action.Nodes/FixedValueDamage.Execute',102691:'Torappu.Battle.Action.Nodes/CheckIfDamageHasSharedFlags.Execute',102734:'Torappu.Battle.Action.Nodes/CheckIfSourceGridPosFaceTargetGridPos.Execute',103402:'Torappu.Battle.Action.Nodes/AssignNearestReachableTileToBB.Execute',103896:'Torappu.Battle.Action.Nodes/BlinkNode.Execute'}
methods=[n.method(i) for i in selectors]
assert all(m['fullname']==selectors[m['index']] for m in methods)
write('native-methods.json',[n.disassemble(m['index']) for m in methods])
types={m['declaringType'] for m in methods}
write('native-types.json',[dict(n.types[t],fullname=n.typename(t),fields=n.fields(t)) for t in sorted(types)])
ranges=[(0x18117372f,0x181173c11),(0x18115fdb0,0x18116036c),(0x181213b35,0x181213c34),(0x18125676f,0x181256bf3),(0x18126c2e7,0x18126c90a)]
for i,(start,end) in enumerate(ranges):
 write('native-branch-'+str(i)+'.json',[n.disassemble_at(start,end-start)])
for i,(start,end) in enumerate([(0x181173897,0x181173c11),(0x18115fead,0x18116036c),(0x181213b4a,0x181213c34),(0x18125686e,0x181256bf3),(0x18126c6a0,0x18126c90a)]):
 write('native-tail-'+str(i)+'.json',[n.disassemble_at(start,end-start)])
# BlinkNode map-coordinate overload selected by "_useRowAndColOnBlackboard=true".
print([(i,n.method(i)['fullname']) for i in range(78600,79000) if 'Blink' in n.method(i)['fullname']],flush=True)
for i,(start,end) in enumerate([(0x18115fefa,0x18116036c),(0x181213bcf,0x181213c34),(0x18126c6bd,0x18126c90a)]):
 write('native-final-'+str(i)+'.json',[n.disassemble_at(start,end-start)])
write('native-blink-map.json',[n.disassemble(78709)])
write('native-blink-map-branch.json',[n.disassemble_at(0x180ae4dd8,0x500)])
