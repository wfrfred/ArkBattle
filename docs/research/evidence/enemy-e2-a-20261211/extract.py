"""E2 A selected tables and manifest-selected behavior components (no modifying sources)."""
import argparse, hashlib, importlib.util, json, pathlib, re, sys
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd()
HERE=pathlib.Path(__file__).resolve().parent
REF=HERE.parent/'enemy-e1-b-20261211/extract.py'
spec=importlib.util.spec_from_file_location('prefabreader', REF)
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
P=ROOT/'assets/arknights-game-data/zh_CN/gamedata'
IDS={'enemy_1001_bigbo','enemy_1050_lslime','enemy_1500_skulsr','enemy_1501_demonk','enemy_1502_crowns','enemy_1504_cqbw','enemy_1509_mousek','enemy_1511_mdrock'}
SELECTION=['battle/enm_pfb_0','battle/enm_pfb_4','battle/enm_pfb_base_0','battle/enm_pfb_17','battle/enm_pfb_18','config/buff_template_holder','battle/prefabs/[uc]projectiles']
def walk(x,path=''):
 if isinstance(x,dict):
  for k,v in x.items():yield from walk(v,path+'/'+k.replace('~','~0').replace('/','~1'))
 elif isinstance(x,list):
  for i,v in enumerate(x):yield from walk(v,path+'/'+str(i))
 else:yield path,x
def tables():
 hand=P/'excel/enemy_handbook_table.json'; db=P/'levels/enemydata/enemy_database.json'; act=P/'excel/activity_table.json'; hh=h.jread(hand)['enemyData']; dd=h.jread(db)['enemies']; activity=h.jread(act)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
 matches=[dict(pointer='/activity/AUTOCHESS/act3autochess/V3_1_1'+p,value=v) for p,v in walk({k:v for k,v in activity.items() if k!='trainingData'}) if isinstance(v,str) and v in IDS]
 effect_keys={p['pointer'].split('/')[6] for p in matches if '/effectBuffInfoDataDict/' in p['pointer']}
 levels=[]
 for f in sorted((P/'levels/activities/act3autochess').glob('level_*.json')):
  if re.search('tr0[1-4]\\.json$',f.name):continue
  v=h.jread(f)
  levels.append(dict(source=h.fingerprint(f),matches=[dict(pointer=p,value=s) for p,s in walk(v) if isinstance(s,str) and s in IDS],towerReferences=[dict(pointer=p,value=s) for p,s in walk(v) if s=='trap_014_tower']))
 return dict(revision='9a71210244df6a1db918b9637a43418c4727a5fd',sources=[h.fingerprint(p) for p in (hand,db,act)],handbook={k:hh[k] for k in sorted(IDS)},database=[dict(pointer='/enemies/'+str(i),value=r) for i,r in enumerate(dd) if r['Key'] in IDS],
 activity=dict(matches=matches,effectBuffInfoDataDict={k:activity['effectBuffInfoDataDict'][k] for k in sorted(effect_keys)},effectInfoDataDict={k:activity['effectInfoDataDict'][k] for k in sorted(effect_keys)}),
 levels=levels,scope='All 60 non-training top-level level JSON; exact leaf strings checked. No explicit spawn/override does not establish runtime bounty level.')
def holder(p,components):
 allrows={}
 for n,d in h.bundle(p)[0]:
  if n.endswith(('.resource','.resS')):continue
  layouts,ext=h.reader.trees(d)
  for o in h.serialized(d)['objects']:
   if o['classid']!=114:continue
   raw=d[o['start']:o['start']+o['size']]
   if b'mousek_shield' not in raw or b'enemy_mdrock_s_2' not in raw:continue
   v=h.reader.decode(raw,layouts[o['typeid']])
   if '_templates' not in v:continue
   digest=h.sha(raw)
   for i,r in enumerate(v['_templates']['Array']):
    allrows[r['templateKey']]=dict(file=n,pathId=str(o['id']),objectSha256=digest,index=i,key=r['templateKey'],value={k:x for k,x in r.items() if k!='eventToActions'},events=[dict(event=x['key'],actions=json.loads(x['value']['SerializedState'])) for x in r['eventToActions']['_items']['Array']])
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
 pending=set(initial); selected=set()
 while pending:
  k=pending.pop()
  if k in selected:continue
  selected.add(k);pending|=set(keys(allrows[k]))-selected
 return dict(source=h.fingerprint(p),directReferences=sorted(initial),templates=[allrows[k] for k in sorted(selected,key=lambda k:allrows[k]['index'])])
def main():
 p=argparse.ArgumentParser();p.add_argument('--game',type=pathlib.Path,default=h.GAME);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 data=a.game/'Arknights_Data';base=data/'StreamingAssets/AB/Windows';hot=data/'PersistentData/Bundles'
 mf=hot/'hot_update_list.json'; m=h.jread(mf);paths={};entries=[]
 for key in SELECTION:
  e=[x for x in m['abInfos'] if x['name'].startswith(key+'.') and x['name'].endswith('.ab')]
  assert len(e)==1,(key,e);entry=e[0];entries.append(entry);name=entry['name'];src=hot/name if (hot/name).exists() else base/name;assert src.exists();paths[key]=src
 spath='anon/76d3c22213155a6eeaed6d0e36b96036.bin'
 mono=hot/spath if (hot/spath).exists() else base/spath
 scripts={(n,o['id']):h.script(o,d) for n,d in h.bundle(mono)[0] if not n.endswith(('.resource','.resS')) for o in h.serialized(d)['objects'] if o['classid']==115}
 prefabs=[h.extract_prefabs(paths[k],scripts,IDS) for k in SELECTION[:5]]
 projectiles={x['fields']['_projectileKey'] for b in prefabs for x in b['components'] if x['fields'].get('_projectileKey')}
 projectiles=h.extract_prefabs(paths[SELECTION[-1]],scripts,projectiles)
 # Omit visual-only behavior; keep actual gameplay component keys/pointers and activation.
 for b in prefabs+[projectiles]:
  b['components']=[r for r in b['components'] if r['script'].get('name') not in ['UberEffectEmitter','ChannelingEffectEmitter','GraphicEffect','AnimatorHooker','AttachEffect','EffectEmitter','EffectBehaviour','SkeletonAnimation','SingleSpineAnimator','BoneFollower','ShadowController','FaceSwitcher','SimpleUnitAnimatorHooker']]
 v=dict(provenance=dict(manifest=h.fingerprint(mf),versionId=m['versionId'],manifestEntries=entries,scriptBundle=h.fingerprint(mono),helper=h.fingerprint(REF)),prefabs=prefabs,projectiles=projectiles,holder=holder(paths[SELECTION[-2]],prefabs+[projectiles]))
 h.dump(a.out/'config.json',v);h.dump(a.out/'tables.json',tables())
 mirror=P/'battle/buff_template_data.json'; events=h.jread(mirror)
 h.dump(a.out/'event-names.json',dict(source=h.fingerprint(mirror),selection={r['key']:list(events.get(r['key'],{}).get('eventToActions',{})) for r in v['holder']['templates']}))
if __name__=='__main__':main()
