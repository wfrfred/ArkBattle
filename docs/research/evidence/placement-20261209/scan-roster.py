from pathlib import Path
import importlib.util, json, sys, re, hashlib
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import Reader,bundle,serialized
s=importlib.util.spec_from_file_location('existing',ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'); helper=importlib.util.module_from_spec(s);s.loader.exec_module(helper)
table_path=ROOT/'assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json'
table=json.loads(table_path.read_text())
base=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights/Arknights_Data/StreamingAssets/AB/Windows/charpack'
out=Path(sys.argv[1])
rows=[]
for p in sorted((ROOT/'packages/battle/src/content/operators').rglob('parameters.ts')):
 match=re.search(r'export const operatorId = "(char_[^"]+)";',p.read_text())
 if not match:continue
 id=match.group(1)
 row=dict(id=id,rawPosition=table[id]['position'],source=str(p.relative_to(ROOT)),status='U')
 try:
  paths=list(base.glob(id+'.*.ab'))
  assert len(paths)==1,paths
  path=paths[0]
  row['bundle']=path.name
  matches=[]
  for filename,data in bundle(path)[0]:
   if filename.endswith(('.resS','.resource')): continue
   state=serialized(data); layouts,externals=helper.helper.trees(data)
   owners=set()
   for obj in state['objects']:
    if obj['classid']==1:
     raw=data[obj['start']:obj['start']+obj['size']]
     reader=Reader(raw); reader.read(reader.val('i')*12); reader.val('i')
     if reader.string()==id:owners.add(obj['id'])
   roots=set()
   for obj in state['objects']:
    if obj['classid']==4:
     raw=data[obj['start']:obj['start']+obj['size']]
     owner=int.from_bytes(raw[4:12],'little',signed=True)
     if owner in owners:
      value=helper.decode(raw,layouts[obj['typeid']])
      if value['m_Father']['m_PathID']==0:roots.add(owner)
   for obj in state['objects']:
    if obj['classid']!=114:continue
    raw=data[obj['start']:obj['start']+obj['size']]
    owner=int.from_bytes(raw[4:12],'little',signed=True)
    if owner not in roots: continue
    layout=layouts[obj['typeid']]
    if not any(x['name']=='_buildCondition' for x in layout): continue
    value=helper.decode(raw,layout)
    pointer=value['common:490']
    script_file=filename if pointer['m_FileID']==0 else externals[pointer['m_FileID']-1]['path'].split('/')[-1]
    matches.append(dict(file=filename,pathId=str(obj['id']),rootPathId=str(owner),scriptFile=script_file,script=pointer,baseValue=value['_buildCondition']['buildableType']))
  assert len(matches)==1,matches
  row.update(matches[0])
  assert row['scriptFile']=='CAB-658d74aab777086fc32b93f385be999a' and row['script']['m_PathID']==-1297314214590689040, 'root script differs from existing witness'
  row['base']={0:'NONE',1:'MELEE',2:'RANGED',3:'ALL'}[row['baseValue']]
  row['status']='match' if row['rawPosition']==row['base'] else 'mismatch'
 except Exception as e:row['error']=str(e)
 rows.append(row)
 print(id,row['rawPosition'],row.get('base'),row['status'],row.get('error',''),flush=True)
 out.write_text(json.dumps(dict(table=str(table_path.relative_to(ROOT)),tableSha256=hashlib.sha256(table_path.read_bytes()).hexdigest(),rows=rows),ensure_ascii=False,indent=2))
