#!/usr/bin/env python3
"""Select E2-B actual bounty/DB/Prefab and effective hot-update Holder bindings."""
import argparse,hashlib,json,pathlib,sys,subprocess,tempfile,re
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd();HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle,serialized,script
from native import fingerprint
P=ROOT/'assets/arknights-game-data/zh_CN/gamedata'
W=P/'levels/activities/act3autochess'
G=pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights/Arknights_Data'
BASE=G/'StreamingAssets/AB/Windows'; HOT=G/'PersistentData/Bundles'
IDS=['enemy_1512_mcmstr','enemy_1513_dekght','enemy_1513_dekght_2','enemy_1516_jakill','enemy_1517_xi','enemy_1525_blkswb','enemy_1535_wlfmster','enemy_1539_reid','enemy_2003_rockman']
PACKS=['battle/enm_pfb_18.884ca5.ab','battle/enm_pfb_19.334374.ab','battle/prefabs/[uc]projectiles.c4ef20.ab','pkgrps/btl_pfb_tokens_0.d11d90.ab']
PREFIX=IDS+['projectile_enemy_'+n for n in ['mcmstr','dekght','jakill','xi','rockman']]+['trap_017_wooden_broke']
MONO='anon/76d3c22213155a6eeaed6d0e36b96036.bin'
BASE_HOLDER='config/buff_template_holder.53b453.ab'; HOT_HOLDER='config/buff_template_holder.cb7c54.ab'
BINDING_TEST=['trap_015_tree','trap_017_wooden_broke','tile_wooden_wall','buff_yin','buff_yang','vgctrl','prison','dusk_c[flag]','blizzard_s[mark]']
def load(p):return json.loads(p.read_text())
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def pointers(x,terms,path=''):
 if isinstance(x,dict):
  for k,v in x.items():
   ptr=path+'/'+k.replace('~','~0').replace('/','~1')
   if k in terms:yield {'pointer':ptr,'value':k,'isKey':True}
   yield from pointers(v,terms,ptr)
 elif isinstance(x,list):
  for i,v in enumerate(x):yield from pointers(v,terms,path+'/'+str(i))
 elif isinstance(x,str) and any(k in x for k in terms):
  yield {'pointer':path,'value':x}
def source(p):return {**fingerprint(p),'repoRelative':str(p.relative_to(ROOT))}
def config(out):
 hp=P/'excel/enemy_handbook_table.json';db=P/'levels/enemydata/enemy_database.json';ap=P/'excel/activity_table.json';bp=P/'buff_table.json';tp=P/'excel/token_table.json';cp=P/'excel/character_table.json'
 hand=load(hp)['enemyData'];dd=load(db)['enemies'];act=load(ap)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
 eff=[k for k,v in act['effectBuffInfoDataDict'].items() if list(pointers(v,IDS))]
 stages=[]; tiles={}
 for f in sorted(W.glob('level_*.json')):
  if re.search(r'tr0[1-4]\.json$',f.name): continue
  v=load(f)
  ts={}
  for t in v.get('mapData',{}).get('tiles',[]):
   key=t['tileKey'];ts[key]=ts.get(key,0)+1;tiles[key]=tiles.get(key,0)+1
  stages.append({'source':source(f),'references':list(pointers(v,IDS)),'modeSpecificTraits':list(pointers(v,BINDING_TEST)),'tileCounts':ts,'patrolCount':sum(1 for _ in pointers(v,['PATROL_MOVE','ALERT']))})
 bb=load(bp)
 nodes={k:bb[k] for k in ['buff_yin','buff_yang','status_resistance[inf]','damage_resistance[inf]','stun','disarmed_combat','enemy_liberty_force'] if k in bb}
 write(out/'configuration.json',{'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','scope':'V3_1_1 nontraining; 60 top-level level files including shared enemy_data lookup; exact bounty effect links and all string/key occurrences. No static actor spawn inferred from configuration name.','sources':[source(p) for p in [hp,db,ap,bp,tp,cp]],'handbook':{k:hand[k] for k in IDS},'enemyDB':{r['Key']:{'pointer':f'/enemies/{i}/Value','levels':r['Value']} for i,r in enumerate(dd) if r['Key'] in IDS},'activity':{'pointer':'/activity/AUTOCHESS/act3autochess/V3_1_1','effectInfoDataDict':{k:act['effectInfoDataDict'][k] for k in eff},'effectBuffInfoDataDict':{k:act['effectBuffInfoDataDict'][k] for k in eff},'idAndModeTraitReferences':list(pointers({k:v for k,v in act.items() if k!='trainingData' and not k.startswith('mode_training')},IDS+BINDING_TEST))},'stages':stages,'tileCounts':tiles,'buffTable':nodes,'companion':{'trap_017_wooden_broke':load(tp)['trap_017_wooden_broke'],'trap_015_tree':load(cp)['trap_015_tree']}})
def manifest(out):
 chosen=PACKS+[MONO,BASE_HOLDER,HOT_HOLDER]
 records=[]
 for base in [BASE,HOT]:
  path=base/'hot_update_list.json';m=load(path)
  entries=[]
  for row in m['abInfos']:
   if row['name'] in chosen:
    p=base/row['name'];entries.append({'entry':row,'present':p.is_file(),'local':fingerprint(p) if p.is_file() else None})
  records.append({'source':fingerprint(path),'versionId':m['versionId'],'manifestName':m['manifestName'],'manifestVersion':m['manifestVersion'],'entries':entries})
 write(out/'manifest.json',records)
def prefabs(out,tmp):
 args=['--out',str(tmp)]
 for n in PREFIX:args+=['--prefix',n]
 for pack in PACKS:args+=['--bundle',pack]
 subprocess.run([sys.executable,str(HERE/'scan.py'),*args],check=True)
 sm={}
 for fn,data in bundle(BASE/MONO)[0]:
  for o in serialized(data)['objects']:
   if o['classid']==115:sm[fn,str(o['id'])]=script(o,data)
 rows=[];sources=[];errors=[]
 for f in sorted(tmp.glob('*.json')):
  if f.name=='index.json':continue
  d=load(f);sources.append(d['source']);errors.extend(d['errors'])
  for r in d['rows']:
   v=r['value']
   if any(x in r['hierarchy'] for x in ['Graphic','Shadow','Others','EmptyAnimator']):continue
   if '_hitEffects' in v or '_replaceHitEffectAfterFirstHit' in v or '_mainEffect' in v and len(v)<20 or '_effectsWhenStart' in v:continue
   r['monoScript']=sm.get((r['scriptFile'],str(r['script']['m_PathID'])))
   r['objectSha256']=r.pop('sha256')
   rows.append(r)
 write(out/'prefabs.json',{'sources':sources+[fingerprint(BASE/MONO)],'scope':'Behavior components only; selected exact local paths; external MonoScript resolved by CAB and PathID.','errors':errors,'rows':rows})
 for name,src in [('holder',HOT/HOT_HOLDER),('holder-base',BASE/BASE_HOLDER)]:
  subprocess.run([sys.executable,str(HERE/'holder.py'),'--scan',str(tmp),'--source',str(src),'--out',str(out/(name+'.json'))],check=True)
 hot=load(out/'holder.json');base=load(out/'holder-base.json')
 write(out/'holder-comparison.json',{'base':base['source'],'holder':base['holder'],'initialKeys':base['initialKeys'],'missing':base['missing'],'sameTemplates':hot['templates']==base['templates'],'selectedTemplatesSha256':hashlib.sha256(json.dumps(hot['templates'],ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()})
 (out/'holder-base.json').unlink()
def main():
 p=argparse.ArgumentParser();p.add_argument('--out',required=True,type=pathlib.Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 config(a.out);manifest(a.out)
 with tempfile.TemporaryDirectory(prefix='ark-e2b-') as tmp:prefabs(a.out,pathlib.Path(tmp))
if __name__=='__main__':main()
