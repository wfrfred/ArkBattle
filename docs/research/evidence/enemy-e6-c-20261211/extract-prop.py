import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'; n=Native(g)
m=next(m for i in range(len(n.methods)) if 'PropLikeEnemy.DoApplyModifier' in (m:=n.method(i))['fullname']);print(m['index'],m['fullname'],flush=True)
r=n.disassemble(m['index'])
out=Path(sys.argv[1]); (out/'native-prop.json').write_text(json.dumps({'provenance':n.provenance(),'result':[r]},indent=2))
print(r['address'],r['end'],r['instructions'][-1],flush=True)
r=n.disassemble_at(0x180b298ba,0x30)
(out/'native-prop-reject.json').write_text(json.dumps({'provenance':n.provenance(),'result':[r]},indent=2))
