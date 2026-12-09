from pathlib import Path
import importlib.util, json, sys, hashlib
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import Reader,bundle,serialized
path=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
s=importlib.util.spec_from_file_location('existing',path); helper=importlib.util.module_from_spec(s); s.loader.exec_module(helper)
game=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
base=game/'Arknights_Data/StreamingAssets/AB/Windows'
wanted=['skchr_ghost_2']
entries=[next((base/'battle/prefabs').glob('[[]uc[]]skills.*.ab'))]
rows=[]; sources=[]; scripts={}
for path in entries:
 print(path,flush=True)
 for filename,data in bundle(path)[0]:
  if filename.endswith(('.resS','.resource')): continue
  if not any(key.encode() in data for key in wanted): continue
  state=serialized(data); layouts,externals=helper.helper.trees(data); sources.append(fingerprint(path))
  names={}; transforms={}
  for obj in state['objects']:
   raw=data[obj['start']:obj['start']+obj['size']]
   if obj['classid']==1:
    reader=Reader(raw); reader.read(reader.val('i')*12); reader.val('i'); names[obj['id']]=reader.string()
   elif obj['classid']==4:
    value=helper.decode(raw,layouts[obj['typeid']]); transforms[obj['id']]=(value['common:374']['m_PathID'],value['m_Father']['m_PathID'])
  by_owner={owner:tid for tid,(owner,_) in transforms.items()}
  for obj in state['objects']:
   if obj['classid']!=114:continue
   raw=data[obj['start']:obj['start']+obj['size']]
   owner=int.from_bytes(raw[4:12],'little',signed=True); hierarchy=[]; tid=by_owner.get(owner)
   while tid:
    go,tid=transforms[tid]; hierarchy.append(names[go])
   hierarchy.reverse()
   if not hierarchy or not any(hierarchy[0].startswith(prefix) for prefix in wanted):continue
   try: value=helper.decode(raw,layouts[obj['typeid']])
   except Exception as e: print('ERR',hierarchy,e); continue
   pointer=value['common:490']
   script_file=filename if pointer['m_FileID']==0 else externals[pointer['m_FileID']-1]['path'].split('/')[-1]
   v=value
   rows.append(dict(bundle=str(path),file=filename,pathId=str(obj['id']),hierarchy=hierarchy,type=layouts[obj['typeid']][0],scriptFile=script_file,script=pointer,objectSha256=hashlib.sha256(raw).hexdigest(),value=v))
  print(len(rows),flush=True)
Path(sys.argv[1]).write_text(json.dumps({'sources':sources,'rows':rows},ensure_ascii=False,indent=2)+'\n')
