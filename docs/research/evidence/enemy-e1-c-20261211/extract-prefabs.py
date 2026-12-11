from pathlib import Path
import json,sys,re,hashlib,importlib.util,argparse
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import Reader,bundle,serialized,script
from native import fingerprint
path=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
s=importlib.util.spec_from_file_location('existing',path); helper=importlib.util.module_from_spec(s);s.loader.exec_module(helper)
game=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
base=game/'Arknights_Data/StreamingAssets/AB/Windows'
parser=argparse.ArgumentParser(); parser.add_argument('--out',type=Path,required=True); args=parser.parse_args()
patterns=re.compile(r'(^|_)(acfnc[a-b]?|acpara|acrefd|aclionk|acdeer|acblk|acspider|acweb|aceel|achest|acrefm|accrit|dzomg|vtswd|vtshld|vtwand|smdeer|vtlionk)(_|\[|$)',re.I)
rows=[]; sources={}; errors=[]; allnames=[]; external=set()
entries=list((base/'battle').glob('enm_pfb*.*.ab'))+list((base/'battle/prefabs').glob('*.ab'))
for path in entries:
 try:
  for filename,data in bundle(path)[0]:
   if filename.endswith(('.resS','.resource')):continue
   if not any(x in data for x in [b'acfnc',b'acpara',b'acrefd',b'aclionk',b'acdeer',b'acblk',b'acspider',b'acweb',b'aceel',b'achest',b'acrefm',b'accrit',b'dzomg',b'vtswd',b'vtshld',b'vtwand',b'smdeer',b'vtlionk']):continue
   state=serialized(data); layouts,externals=helper.helper.trees(data)
   names={}; transforms={}
   for obj in state['objects']:
    raw=data[obj['start']:obj['start']+obj['size']]
    if obj['classid']==1:
     r=Reader(raw);r.read(r.val('i')*12);r.val('i');names[obj['id']]=r.string()
    elif obj['classid']==4:
     v=helper.decode(raw,layouts[obj['typeid']]);transforms[obj['id']]=(v['common:374']['m_PathID'],v['m_Father']['m_PathID'])
   by_owner={o:t for t,(o,_) in transforms.items()}
   for obj in state['objects']:
    if obj['classid']!=114:continue
    raw=data[obj['start']:obj['start']+obj['size']];o=int.from_bytes(raw[4:12],'little',signed=True)
    tid=by_owner.get(o); h=[]
    while tid and tid in transforms:
     go,tid=transforms[tid];h.append(names[go])
    h.reverse()
    if not h or not patterns.search(h[0]):continue
    if h[0] in ('enemy_1221_dzomg_2','enemy_1559_vtlionk','enemy_2054_smdeer'):continue
    try:v=helper.decode(raw,layouts[obj['typeid']])
    except Exception as e:errors.append((filename,obj['id'],h,str(e)));continue
    ptr=v['common:490']; sf=filename if ptr['m_FileID']==0 else externals[ptr['m_FileID']-1]['path'].split('/')[-1]
    external.add(sf)
    props={k:x for k,x in v.items() if not k.startswith('common:')}
    if not props:continue
    rows.append(dict(bundle=str(path.relative_to(base)),file=filename,pathId=obj['id'],hierarchy=h,objectSha256=hashlib.sha256(raw).hexdigest(),scriptPPtr=ptr,scriptFile=sf,enabled=v.get('common:349'),value=props))
    sources[str(path.relative_to(base))]=fingerprint(path)
    allnames.append(h[0])
 except Exception as e:errors.append((str(path),str(e)))
 print(path.name,len(rows),flush=True)
scripts={}
# MonoScripts are in anonymous serialized files; test existing exact CAB path fingerprints.
import subprocess
for sf in external:
 fpaths=subprocess.run(['rg','-a','-l','-F',sf,str(base/'anon')],text=True,capture_output=True).stdout.splitlines()
 for p in map(Path,fpaths):
  for f,d in bundle(p)[0]:
   if f!=sf:continue
   for o in serialized(d)['objects']:
    if o['classid']==115: scripts[(f,o['id'])]=script(o,d)
   sources[str(p.relative_to(base))]=fingerprint(p)
for r in rows:r['script']=scripts.get((r['scriptFile'],r['scriptPPtr']['m_PathID']))
excludedScriptClasses=['UberEffectEmitter', 'BoneFollower', 'ShadowController', 'SkeletonAnimation', 'SingleSpineAnimator', 'EffectBehaviour', 'ChainLightningEffectBehaviour', 'BoxColliderLineEffectBehaviour', 'EffectWhenPlayAnimation', 'SimpleUnitAnimatorHooker', 'EmptyAnimator']
rows=[r for r in rows if r['script'] is None or r['script']['cl'] not in excludedScriptClasses]
print('root names',sorted(set(allnames)), 'errors',errors,'unresolved',sum(r['script']==None for r in rows))
args.out.write_text(json.dumps(dict(sources=sources,tools=[fingerprint(ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'),fingerprint(ROOT/'.agents/skills/arkbattle-native-research/scripts/unity_assets.py'),fingerprint(helper.HELPER)],selection=patterns.pattern,excludedComparisonRoots=['enemy_1221_dzomg_2','enemy_1559_vtlionk','enemy_2054_smdeer'],excludedScriptClasses=excludedScriptClasses,errors=errors,rows=rows),ensure_ascii=False,indent=2))
