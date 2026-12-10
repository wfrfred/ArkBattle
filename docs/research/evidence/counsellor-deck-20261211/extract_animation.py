from pathlib import Path
import sys,hashlib,json,subprocess,importlib.util
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from unity_assets import bundle,serialized,Reader
def fingerprint(p): return {'path':str(p),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
p=Path('docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py')
spec=importlib.util.spec_from_file_location('helper',p); h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
game=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
spine=Path.home()/'workspace/Arknights-Universal-Engine/packages/spine/src/skeleton.js'
path=next((game/'Arknights_Data/StreamingAssets/AB/Windows/chararts').glob(sys.argv[1]+'*.ab'))
names=['Attack','Skill_1','Skill_2','Skill_3_Begin','Skill_3_Loop','Skill_3_Attack_2','Skill_3_Idle','Skill_2_Begin','Skill_2_Loop','Skill_2_Attack_2','Skill_2_Idle']
rows=[];mappers=[];bindings=[]
for cab,data in bundle(path)[0]:
 if cab.endswith(('.resS','.resource')):continue
 layouts,ext=h.helper.trees(data)
 for obj in serialized(data)['objects']:
  raw=data[obj['start']:obj['start']+obj['size']]
  if obj['classid']==49:
   r=Reader(raw);name=r.string();payload=r.read(r.val('i'))
   if len(payload)<100 or b'3.8' not in payload[:100]:continue
   js='import {readSkeleton} from '+json.dumps(str(spine))+';import fs from "node:fs";const s=readSkeleton(fs.readFileSync(0));console.log(JSON.stringify(s.animations.filter(a=>/attack|skill|start/i.test(a.name)).map(a=>({name:a.name,duration:a.duration,frames:a.duration*30,events:a.events.map(e=>({name:s.events[e.event].name,...e,frames:e.time*30}))}))));'
   timings=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=payload))
   rows.append(dict(file=cab,pathId=str(obj['id']),name=name,payloadSha256=hashlib.sha256(payload).hexdigest(),animations=timings))
  elif obj['classid']==114:
   try:v=h.decode(raw,layouts[obj['typeid']])
   except Exception:continue
   if '_animations' in v:
    mappers.append(dict(file=cab,pathId=str(obj['id']),hash=hashlib.sha256(raw).hexdigest(),animations=[x for x in v['_animations']['Array'] if any(p in x.get('animKey','').lower() for p in ('attack','skill','start'))],front=v.get('_front'),back=v.get('_back'),script=v.get('common:490')))
for cab,data in bundle(path)[0]:
 if cab.endswith(('.resS','.resource')):continue
 layouts,_=h.helper.trees(data);objects={o['id']:o for o in serialized(data)['objects']}
 for mapper in mappers:
  for side in ['front','back']:
   compid=mapper[side]['skeleton']['m_PathID']; comp=objects[compid]
   cv=h.decode(data[comp['start']:comp['start']+comp['size']],layouts[comp['typeid']])
   aid=cv['skeletonDataAsset']['m_PathID'];asset=objects[aid]
   av=h.decode(data[asset['start']:asset['start']+asset['size']],layouts[asset['typeid']])
   bindings.append(dict(file=cab,side=side,mapper=mapper['pathId'],component=str(compid),asset=str(aid),skeleton=str(av['skeletonJSON']['m_PathID'])))
out=dict(provenance=dict(collectedOn='2026-12-11',scope='One charart bundle, selected animation durations and event names',source=fingerprint(path),decoder=fingerprint(spine)),result=dict(skeletons=rows,mappers=mappers,bindings=bindings))
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
