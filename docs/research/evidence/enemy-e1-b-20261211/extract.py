import argparse, hashlib, importlib.util, json, re, sys, struct
from pathlib import Path
sys.dont_write_bytecode=True
ROOT=Path.cwd()
TOOLS=ROOT/'.agents/skills/arkbattle-native-research/scripts'
sys.path.insert(0,str(TOOLS))
from native import fingerprint
from unity_assets import bundle, serialized, script
HELPER=ROOT/'docs/research/evidence/nymph-action-settlement-20261103/projectile/decode_projectile.py'
spec=importlib.util.spec_from_file_location('tree_reader',HELPER); reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader)
GAME=Path('/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights')
ids=set(['enemy_9016_acstmr','enemy_9017_achunt','enemy_9017_achunt_2','enemy_9018_actrpa','enemy_9019_actrpb','enemy_9020_actrpc','enemy_9021_acduml','enemy_9021_acduml_2','enemy_9022_acdumm','enemy_9023_acdums','enemy_9024_acsgnt','enemy_9025_aclts','enemy_9026_acltm','enemy_9027_acfnca','enemy_9028_acfncb'])
# 9029 is separate slice; associated summoner via existing evidence, optionally extract for linkage
def sha(b):return hashlib.sha256(b).hexdigest()
def jread(p):return json.loads(p.read_text())
def dump(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def selected_levels(root, refs):
 rows=[]
 for p in sorted((root/'levels/activities/act3autochess').glob('*.json')):
  v=jread(p)
  nodes=[]
  # Exact nodes selecting the referenced id (also nested via own enemy overrides)
  def walk(x,path=''):
   if isinstance(x,dict):
    if any(isinstance(y,str) and y in ids for y in x.values()):
     nodes.append(dict(pointer=path,value=x))
     return
    for k,y in x.items(): walk(y,path+'/'+k.replace('~','~0').replace('/','~1'))
   elif isinstance(x,list):
    for i,y in enumerate(x):walk(y,path+'/'+str(i))
  walk(v)
  if nodes:
   # gather spawns by alias keys used by dbRefs. Some alias keys are arbitrary.
   aliases={x['value'].get('id') for x in nodes if x['pointer'].startswith('/enemyDbRefs/')}
   aliases |= {x['value'].get('key') for x in nodes if x['pointer'].startswith('/enemyDbRefs/')}
   aliases.discard(None)
   # include enemyDbRefs themselves, all direct actions, plus relevant runes whose refs are aliases
   for i,x in enumerate(v.get('enemyDbRefs') or []):
    if x.get('id') in ids or x.get('key') in ids:
     aliases.add(x.get('id')); aliases.add(x.get('key'))
   aliases.discard(None)
   def actions(x,path=''):
    if isinstance(x,dict):
     if 'actionType' in x and x.get('key') in aliases and not any(n['pointer']==path for n in nodes):
      nodes.append(dict(pointer=path,value=x))
     for k,y in x.items(): actions(y,path+'/'+k.replace('~','~0').replace('/','~1'))
    elif isinstance(x,list):
     for i,y in enumerate(x): actions(y,path+'/'+str(i))
   actions(v)
   for n in list(nodes):
    a=n['value']; pointer=n['pointer']
    if a.get('actionType')!='SPAWN':continue
    index=a.get('routeIndex'); routeList='extraRoutes' if pointer.startswith('/branches/') else 'routes'
    if isinstance(index,int) and 0<=index<len(v.get(routeList) or []):
     rp='/'+routeList+'/'+str(index)
     if not any(x['pointer']==rp for x in nodes):nodes.append(dict(pointer=rp,value=v[routeList][index]))
   rows.append(dict(source=fingerprint(p), levelId=v['levelId'],file=p.name,nodes=nodes))
 return rows
def tables():
 root=ROOT/'assets/arknights-game-data/zh_CN/gamedata'
 h=root/'excel/enemy_handbook_table.json'; d=root/'levels/enemydata/enemy_database.json'; a=root/'excel/activity_table.json'
 handbook=jread(h)['enemyData']; db=jread(d)['enemies']; activity=jread(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
 nodes=[]
 def walk(x,path=''):
  if isinstance(x,dict):
   if any(isinstance(y,str) and y in ids for y in x.values()) or any(k in ids for k in x):nodes.append(dict(pointer=path,value=x));return
   for k,y in x.items(): walk(y,path+'/'+k.replace('~','~0').replace('/','~1'))
  elif isinstance(x,list):
   if any(isinstance(y,str) and y in ids for y in x):nodes.append(dict(pointer=path,value=x));return
   for i,y in enumerate(x):walk(y,path+'/'+str(i))
 walk(activity,'/activity/AUTOCHESS/act3autochess/V3_1_1')
 return dict(provenance=dict(tableRevision='9a71210244df6a1db918b9637a43418c4727a5fd',sources=[fingerprint(p) for p in (h,d,a)]),
             handbook=[dict(pointer='/enemyData/'+k,value=handbook[k]) for k in sorted(ids) if k in handbook],
             database=[dict(pointer='/enemies/'+str(i),value=x) for i,x in enumerate(db) if x['Key'] in ids],
             activity=nodes,levels=selected_levels(root,None))
def extract_prefabs(p,script_map,roots=ids):
 out=[]; failures=[]
 for n,dat in bundle(p)[0]:
  if n.endswith(('.resource','.resS')):continue
  layouts,ext=reader.trees(dat);objs=serialized(dat)['objects'];names={};parent={};enabled={}
  for o in objs:
   if o['classid'] not in (1,4):continue
   raw=dat[o['start']:o['start']+o['size']]
   try:value=reader.decode(raw,layouts[o['typeid']])
   except Exception as e:
    failures.append(dict(pathId=o['id'],classId=o['classid'],error=str(e)));continue
   if o['classid']==1:
    names[o['id']]=value['common:427'];enabled[o['id']]=value.get('m_IsActive',value.get('common:171',None))
   else:parent[o['id']]=(value['common:374']['m_PathID'],value['m_Father']['m_PathID'])
  transform_of={owner:node for node,(owner,_) in parent.items()}
  for o in objs:
   if o['classid'] not in (114,58,61,70,50):continue
   raw=dat[o['start']:o['start']+o['size']]
   owner=struct.unpack_from('<q',raw,4)[0];node=transform_of.get(owner);hier=[]
   while node and node in parent:
    go,node=parent[node];hier.append(names[go])
   if not hier or hier[-1] not in roots:continue
   try:
    v=reader.decode(raw,layouts[o['typeid']]);pnt=v.get('common:490',{'m_FileID':0,'m_PathID':0});sf=ext[pnt['m_FileID']-1]['path'].split('/')[-1] if pnt['m_FileID']>0 else n
    binding=script_map.get((sf,pnt['m_PathID']),{'unresolved':True}) if o['classid']==114 else {'ns':'UnityEngine','name':{58:'CircleCollider2D',61:'BoxCollider2D',70:'CapsuleCollider2D',50:'Rigidbody2D'}[o['classid']]}
    out.append(dict(file=n,pathId=str(o['id']),objectSha256=sha(raw),hierarchy=hier[::-1],ownerActive=enabled.get(owner),enabled=v.get('common:349'),scriptFile=sf,scriptPathId=str(pnt['m_PathID']),script=binding,fields={k:x for k,x in v.items() if k.startswith('_') or k not in ('common:374','common:349','common:490','common:427')}))
   except Exception as e:
    failures.append(dict(hierarchy=hier[::-1],pathId=o['id'],classId=o['classid'],error=str(e)))
 return dict(source=fingerprint(p),components=out,failures=failures)
def holder(p,components):
 rows=[]; allrows={}
 for n,d in bundle(p)[0]:
  if n.endswith(('.resource','.resS')):continue
  layouts,ext=reader.trees(d)
  for o in serialized(d)['objects']:
   if o['classid']!=114:continue
   raw=d[o['start']:o['start']+o['size']]
   if b'achunt' not in raw or b'acduml' not in raw:continue
   v=reader.decode(raw,layouts[o['typeid']])
   if '_templates' not in v:continue
   digest=sha(raw)
   for i,r in enumerate(v['_templates']['Array']):
    key=r['templateKey']
    if True:
     event=[]
     for x in r['eventToActions']['_items']['Array']:
      event.append(dict(event=x['key'],actions=json.loads(x['value']['SerializedState'])))
     allrows[key]=dict(file=n,pathId=str(o['id']),objectSha256=digest,index=i,key=key,value={k:x for k,x in r.items() if k!='eventToActions'},events=event)
 def keys(x):
  if isinstance(x,str):
   if x.startswith(('[','{')):
    try:yield from keys(json.loads(x))
    except Exception:pass
   if x in allrows:yield x
  elif isinstance(x,list):
   for y in x:yield from keys(y)
  elif isinstance(x,dict):
   for y in x.values():yield from keys(y)
 initial=set(keys(components))
 pending=initial|{k for k in allrows if re.search(r'(?i)(acstmr|achunt|actrp[abc]|acduml|acdumm|acdums|acsgnt|aclts|acltm|aclt\[|acfnc[ab]?)',k)}
 selected=set()
 while pending:
  k=pending.pop()
  if k in selected:continue
  selected.add(k);pending |= set(keys(allrows[k]))-selected
 return dict(source=fingerprint(p),directReferences=sorted(initial),templates=[allrows[k] for k in sorted(selected,key=lambda k:allrows[k]['index'])])
def main():
 p=argparse.ArgumentParser();p.add_argument('--game',type=Path,default=GAME);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 data=a.game/'Arknights_Data';base=data/'StreamingAssets/AB/Windows';hot=data/'PersistentData/Bundles'
 # known prefab bundles contain target roots, verified using data search
 mf=hot/'hot_update_list.json';manifest=jread(mf)
 sel=['battle/enm_pfb_28','battle/enm_pfb_29','battle/enm_pfb_36','config/buff_template_holder','battle/prefabs/[uc]projectiles']
 # match manifest actual basename, prefer cached, fallback same-name base
 paths={};entries=[]
 for key in sel:
  m=[x for x in manifest['abInfos'] if x['name'].startswith(key+'.') and x['name'].endswith('.ab')]
  assert len(m)==1,(key,m);entry=m[0];entries.append(entry)
  name=entry['name'];file=hot/name if (hot/name).exists() else base/name
  assert file.exists(),file;paths[key]=file
 spath='anon/76d3c22213155a6eeaed6d0e36b96036.bin'
 mono=hot/spath if (hot/spath).exists() else base/spath
 # mono script actual CAB + PathID, not pathID alone
 scripts={(n,o['id']):script(o,d) for n,d in bundle(mono)[0] if not n.endswith(('.resource','.resS')) for o in serialized(d)['objects'] if o['classid']==115}
 prefabs=[extract_prefabs(paths[k],scripts) for k in sel[:3]]
 projectiles={x['fields']['_projectileKey'] for b in prefabs for x in b['components'] if x['fields'].get('_projectileKey')}
 projectiles |= {'projectile_enemy_acstmr', 'projectile_enemy_acstmr_s1'}
 projectiles=extract_prefabs(paths[sel[4]],scripts,projectiles)
 v=dict(provenance=dict(manifest=fingerprint(mf),versionId=manifest['versionId'],manifestEntries=entries,scriptBundle=fingerprint(mono),helper=fingerprint(HELPER)),prefabs=prefabs,projectiles=projectiles,holder=holder(paths[sel[3]],prefabs+[projectiles]))
 dump(a.out/'config.json',v);dump(a.out/'tables.json',tables())
if __name__=='__main__':main()
