from pathlib import Path
import hashlib,json,re,sys
sys.dont_write_bytecode=True
ROOT=Path.cwd(); BASE=ROOT/'assets/arknights-game-data/zh_CN/gamedata'
out=Path(sys.argv[1])
ids=set('enemy_9029_acfnc enemy_9029_acfnc_2 enemy_9030_acpara enemy_9031_acrefd enemy_9032_aclionk enemy_9033_acdeer enemy_9034_acblk enemy_9035_acspider enemy_9035_acspider_2 enemy_9036_acweb enemy_9037_aceel enemy_9037_aceel_2 enemy_9038_achest enemy_9039_acrefm enemy_9040_accrit enemy_9027_acfnca enemy_9028_acfncb enemy_1221_dzomg enemy_10028_vtswd enemy_10029_vtshld enemy_10030_vtwand'.split())
def stamp(p):
 return dict(path=str(p.relative_to(ROOT)),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest())
def load(p):return json.loads(p.read_text())
def walk(x,path=''):
 if isinstance(x,dict):
  for k,v in x.items():
   q=path+'/'+k.replace('~','~0').replace('/','~1')
   if k in ids:yield (q,v)
   yield from walk(v,q)
 elif isinstance(x,list):
  for i,v in enumerate(x):yield from walk(v,path+'/'+str(i))
 elif isinstance(x,str) and x in ids:yield (path,x)
p=BASE/'excel/enemy_handbook_table.json'; h=load(p); handbook={k:v for k,v in h['enemyData'].items() if k in ids}
q=BASE/'levels/enemydata/enemy_database.json'; d=load(q); db=[dict(pointer=f'/enemies/{i}',value=x) for i,x in enumerate(d['enemies']) if x['Key'] in ids]
a=BASE/'excel/activity_table.json'; act=load(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']; selected={k:v for k,v in act.items() if k!='trainingData'}
for k in ['modeDataDict','modeGroupDataDict','battleDataDict']:selected[k]={i:x for i,x in selected[k].items() if not i.startswith('mode_training_')}
activity=list(walk(selected,'/activity/AUTOCHESS/act3autochess/V3_1_1'))
for field in ('effectInfoDataDict','skillInfoDataDict','effectBuffInfoDataDict'):activity.append((f'/activity/AUTOCHESS/act3autochess/V3_1_1/{field}/aceffect_band_100',act[field]['aceffect_band_100']))
b=BASE/'buff_table.json'; raw=load(b); buffs={k:raw[k] for k in ('disarmed_and_cant_use_skill','disarmed_combat','damage_resistance','damage_resistance[inf]') if k in raw}
t=BASE/'battle/buff_template_data.json'; raw=load(t); templateKeys=[x['templateKey'] for x in load(out.parent/'holder.json')['templates']]; templates={k:raw[k] for k in templateKeys if k in raw}
levels=[]; levelPaths=sorted(x for x in (BASE/'levels/activities/act3autochess').glob('*.json') if not re.search('_tr0[1-4]',x.name))
for f in levelPaths:
 d=load(f); refs=[dict(pointer=f'/enemyDbRefs/{i}',value=x) for i,x in enumerate(d['enemyDbRefs'] or []) if x['id'] in ids]; hits=[]
 for k in ('waves','branches','predefines','hardPredefines'):
  hits.extend(walk(d.get(k),'/'+k))
 row=dict(source=stamp(f),refs=refs,hits=hits)
 if refs or hits:
  row['relevantBranches']={k:v for k,v in (d.get('branches') or {}).items() if k in ('acfnca','left_acfncb','right_acfncb','boss_battle_multi_player')}
  indexes={a['routeIndex'] for branch in row['relevantBranches'].values() for phase in branch['phases'] for a in phase['actions'] if a['actionType']=='SPAWN'}
  row['extraRoutes']={str(i):d['extraRoutes'][i] for i in sorted(indexes)}
 if any(x['value']['id']=='enemy_9033_acdeer' for x in refs): row['waves']=d['waves']
 levels.append(row)
out.write_text(json.dumps(dict(revision='9a71210244df6a1db918b9637a43418c4727a5fd', sources=list(map(stamp,[p,q,a,b,t])),selectedIds=sorted(ids),handbook=handbook,database=db,activity=activity,levels=levels,buffs=buffs,templates=templates),ensure_ascii=False,indent=2))
