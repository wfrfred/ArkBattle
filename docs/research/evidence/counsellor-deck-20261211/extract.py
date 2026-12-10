from pathlib import Path
import importlib.util, json, sys, hashlib, argparse, subprocess
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import Reader,bundle,serialized
path=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
s=importlib.util.spec_from_file_location('existing',path); helper=importlib.util.module_from_spec(s); s.loader.exec_module(helper)
parser=argparse.ArgumentParser(); parser.add_argument('--game',type=Path,default=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'); parser.add_argument('--out',type=Path,required=True); args=parser.parse_args(); game=args.game
base=game/'Arknights_Data/StreamingAssets/AB/Windows'
wanted=['skchr_svash2_','svash2_equip','makiri_equip_1_1_p1','char_1045_svash2','projectile_chr_svash2','sktok_svash2_','token_10057_svash2_eagle']
entries=[next((base/'battle/prefabs').glob(f'[[]uc[]]{n}.*.ab')) for n in ['skills','equips','projectiles']] + [next((base/'charpack').glob(f'{n}.*.ab')) for n in wanted if n.startswith('char_')]
entries += sorted((base/'pkgrps').glob('btl_pfb_tokens_*.ab'))
rows=[]
inputs={}
for path in entries:
 inputs[str(path.relative_to(base))]=fingerprint(path)
 for filename,data in bundle(path)[0]:
  if filename.endswith(('.resS','.resource')): continue
  state=serialized(data); layouts,externals=helper.helper.trees(data)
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
   v={k:v for k,v in value.items() if not k.startswith('common:')}
   if not any(k in v for k in ('_buffs','_selector','_attack','_modes','_cardPolicy','_maxDeployCount','_animKey','_metadata','_overrideId','_beginAnim','_oneshotAnim','_speed','_collisionRadius','_lifeTime','_token','_tokenId','_targetSide','_checkers','_occupyDeployCnt')):continue
   rows.append(dict(bundle=str(path.relative_to(base)),file=filename,pathId=str(obj['id']),hierarchy=hierarchy,scriptFile=script_file,script=pointer,enabled=value.get('common:349'),sha256=hashlib.sha256(raw).hexdigest(),value=v))

data=ROOT/'assets/arknights-game-data'
basepaths={name:data/'zh_CN/gamedata'/rel for name,rel in [('character','excel/character_table.json'),('skill','excel/skill_table.json'),('equip','excel/uniequip_table.json'),('battleEquip','excel/battle_equip_table.json'),('buff','battle/buff_template_data.json')]}
tables={}
for name,path in basepaths.items():
 table=json.loads(path.read_text())
 if name=='character': selected={k:{f:v.get(f) for f in ('name','subProfessionId','description','phases','talents','displayTokenDict','skills')} for k,v in table.items() if k=='char_1045_svash2' or k.startswith('token_10057_svash2') or k=='char_4199_makiri'}
 elif name=='skill': selected={k:v['levels'] for k,v in table.items() if k.startswith(('skchr_svash2_','sktok_svash2_'))}
 elif name=='equip': selected={k:{f:v.get(f) for f in ('charId','typeName1','typeName2')} for k,v in table['equipDict'].items() if v.get('typeName1')=='CSR'}
 elif name=='battleEquip': selected={k:v for k,v in table.items() if k in ('uniequip_002_svash2','uniequip_002_makiri')}
 else: selected={k:v for k,v in table.items() if k.startswith('svash2_')}
 tables[name]={'source':fingerprint(path),'selection':selected}
result={'provenance':{'date':'2026-12-11','scope':'Current original table subset and decoded matching resource components; no runtime or XLua observation','tableRevision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=data,text=True).strip(),'inputs':inputs},'tables':tables,'components':rows}
args.out.parent.mkdir(parents=True,exist_ok=True)
args.out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
