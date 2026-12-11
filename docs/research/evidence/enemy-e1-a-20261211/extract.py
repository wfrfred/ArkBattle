#!/usr/bin/env python3
"""Select E1 A actual data/Prefab/Holder and companion sources; read-only input."""
import argparse, hashlib, json, pathlib, sys, tempfile, importlib.util, subprocess, re
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd(); HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle,serialized,script
from native import fingerprint
P=ROOT/'assets/arknights-game-data/zh_CN/gamedata'; W=P/'levels/activities/act3autochess'
IDS=['enemy_1521_dslily','enemy_2124_dyjsfg','enemy_9006_actoxi','enemy_9007_acelem','enemy_9008_acbunn','enemy_9009_acfort','enemy_9010_acpupp','enemy_9011_acrefr','enemy_9012_acloon','enemy_9013_acstmk','enemy_9013_acstmk_2','enemy_9014_acstma','enemy_9015_acstmb','enemy_9016_acstmr','enemy_1005_yokai','enemy_2123_dyjsww']
BASE=pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights/Arknights_Data/StreamingAssets/AB/Windows'

def load(p):return json.loads(p.read_text())
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def fp(p):return {**fingerprint(p),'repoRelative':str(p.relative_to(ROOT))}

def configuration(out):
 hand=P/'excel/enemy_handbook_table.json'; db=P/'levels/enemydata/enemy_database.json'; act=P/'excel/activity_table.json'; ct=P/'excel/character_table.json'; sk=P/'excel/skill_table.json';
 a=load(act)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']; hh=load(hand)['enemyData']; dd={r['Key']:r['Value'] for r in load(db)['enemies']};
 stages=[]; files=sorted(f for f in W.glob('level_*.json') if not re.search('tr0[1-4]\\.json$',f.name));
 for f in files:
  v=load(f); refs=[{'pointer':f'/enemyDbRefs/{i}','node':r} for i,r in enumerate(v.get('enemyDbRefs') or []) if r['id'] in IDS];
  branches={k:b for k,b in (v.get('branches') or {}).items() if k in ['dslily_dstnta','boss_summon_enemy','left_hand_blink','right_hand_blink','left_hand_origin','right_hand_origin','dragon'] and (k!='boss_summon_enemy' or any(x['node']['id'].startswith('enemy_9013_') for x in refs))}
  if not any(x['node']['id']=='enemy_9012_acloon' for x in refs): branches.pop('dragon',None)
  pre=[{'pointer':f'/predefines/tokenInsts/{i}','node':x} for i,x in enumerate((v.get('predefines') or {}).get('tokenInsts') or []) if x.get('inst',{}).get('characterKey')=='trap_039_dstnta'];
  stages.append({'source':fp(f),'refs':refs,'branches':branches,'predefines':pre,'selectedRoutes':{str(i):v['routes'][i] for i in sorted({a['routeIndex'] for b in branches.values() for ph in b['phases'] for a in ph['actions'] if a['routeIndex']>=0}) if i<len(v['routes'])}})
 scope={'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','selection':'Top-level 60 non-training level JSON including level_autochess_enemy_data as lookup only. Source table paths and original nodes, not normalized values.','sources':[fp(p) for p in [hand,db,act,ct,sk]],'handbook':{x:hh[x] for x in IDS if x in hh},'db':{x:dd[x] for x in IDS if x in dd},'activity':{'pointer':'/activity/AUTOCHESS/act3autochess/V3_1_1','specialEnemyInfoDict':{x:a['specialEnemyInfoDict'][x] for x in IDS if x in a['specialEnemyInfoDict']},'enemyInfoDict':{k:[x for x in v if x in IDS] for k,v in a['enemyInfoDict'].items()},'battleDataDict':{k:{n:[l for l in ls if any(z in l['levelId'] for z in ['h07_01','h07_04','h07_11','h08_01','h08_02','h08_03','h08_05','h08_06'])] for n,ls in v.items()} for k,v in a['battleDataDict'].items() if not k.startswith('mode_training')}},'levels':stages,'trap_039_dstnta':load(ct)['trap_039_dstnta'],'sktok_dstnta':load(sk)['sktok_dstnta']}
 write(out/'configuration.json',scope)

def prefabs(out,tmp):
 args=['--out',str(tmp/'scan')]
 for name in ['enemy_1521_dslily','enemy_2124_dyjsfg','enemy_9006_actoxi','enemy_9007_acelem','enemy_9008_acbunn','enemy_9009_acfort','enemy_9010_acpupp','enemy_9011_acrefr','enemy_9012_acloon','enemy_9013_acstmk','enemy_9014_acstma','enemy_9015_acstmb','enemy_9016_acstmr','trap_039_dstnta','sktok_dstnta','projectile_enemy_actoxi','projectile_enemy_acbunn','projectile_enemy_acfort','projectile_enemy_acloon','projectile_enemy_acstmr']:
  args+=['--prefix',name]
 for name in ['battle/enm_pfb_18.884ca5.ab','battle/enm_pfb_28.9157ab.ab','pkgrps/btl_pfb_tokens_0.d11d90.ab','battle/prefabs/[uc]skills.9ad938.ab','battle/prefabs/[uc]projectiles.c4ef20.ab']:
  args+=['--bundle',name]
 subprocess.run([sys.executable,str(HERE/'scan.py'),*args],check=True)
 sp=BASE/'anon/76d3c22213155a6eeaed6d0e36b96036.bin'; scriptmap={}
 for fn,data in bundle(sp)[0]:
  for obj in serialized(data)['objects']:
   if obj['classid']==115:scriptmap[fn,str(obj['id'])]=script(obj,data)
 sources=[]; rows=[]; errors=[]
 for f in sorted((tmp/'scan').glob('*.json')):
  if f.name=='index.json':continue
  z=load(f);sources.append(z['source']);errors.extend(z['errors']);
  for r in z['rows']:
   v=r['value']; hier=r['hierarchy'];
   if any(x in hier for x in ['Graphic','Shadow','Others','EmptyAnimator']):continue
   if '_hitEffects' in v or '_replaceHitEffectAfterFirstHit' in v or '_mainEffect' in v and len(v)<20:continue
   sf=r.get('scriptFile');pid=str(r['script'].get('m_PathID')); r['monoScript']=scriptmap.get((sf,pid)); r['objectSha256']=r.pop('sha256');rows.append(r)
 write(out/'prefabs.json',{'sources':sources+[fingerprint(sp)],'scope':'Selected behavior components, hierarchy + serialized file/path IDs and object fingerprints; decoded fields (not raw binaries). Visual-only components omitted. MonoScript resolved only for exact external file matches.','errors':errors,'rows':rows})
 subprocess.run([sys.executable,str(HERE/'holder.py'),'--scan',str(tmp/'scan'),'--out',str(out/'holder.json')],check=True)

def main():
 p=argparse.ArgumentParser(); p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);configuration(a.out)
 with tempfile.TemporaryDirectory(prefix='ark-enemy-e1-a-') as t:prefabs(a.out,pathlib.Path(t))
if __name__=='__main__':main()
