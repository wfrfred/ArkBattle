import sys, pathlib, struct, importlib.util, collections, concurrent.futures, json, re, hashlib
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from unity_assets import Reader,bundle,serialized,script
from native import DEFAULT_GAME
spec=importlib.util.spec_from_file_location("helper", "docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py")
helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
game=pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
base=game/'Arknights_Data/StreamingAssets/AB/Windows'; upd=game/'Arknights_Data/PersistentData/Bundles'
script_map={}
p=base/'anon/76d3c22213155a6eeaed6d0e36b96036.bin'
for n,d in bundle(p)[0]:
 if n.endswith(('.resS','.resource')):continue
 for o in serialized(d)['objects']:
  if o['classid']==115:
   s=script(o,d);script_map[(n,int(s['id']))]=s
motion_rx=re.compile('move|trace|walk|chase|dash|locomotion|route|path|patrol|travel|shift|cursor|relocate|fly|teleport|jump|roll|position|transport|motion',re.I)
def suspicious(s):
 return s and (('Battle' in s['ns'] and motion_rx.search(s['cl']) and not any(k in s['ns'] for k in ['.Projectiles','.UI','.Effects','.Tiles'])) or s['cl']=='Enemy')
def scan(p):
 result={'path':str(p), 'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'scripts':{},'unresolved':{},'roots':[], 'candidates':[], 'errors':[]}
 counts=collections.Counter(); unknown=collections.Counter()
 try:
  for n,d in bundle(p)[0]:
   if n.endswith(('.resS','.resource')):continue
   obs=serialized(d)['objects']; layouts,ext=helper.helper.trees(d)
   names={}; transforms={}
   for o in obs:
    raw=d[o['start']:o['start']+o['size']]
    if o['classid']==1:
     r=Reader(raw); r.read(r.val('i')*12);r.val('i');names[o['id']]=r.string()
    elif o['classid']==4:
     v=helper.decode(raw,layouts[o['typeid']]);transforms[o['id']]=(v['common:374']['m_PathID'],v['m_Father']['m_PathID'])
   by_owner={owner:tid for tid,(owner,_) in transforms.items()}
   def hierarchy(owner):
    a=[];t=by_owner.get(owner)
    while t:
     go,t=transforms[t];a.append(names[go])
    return a[::-1]
   for o in obs:
    if o['classid']!=114 or o['size']<28:continue
    raw=d[o['start']:o['start']+o['size']]
    fi,pi=struct.unpack_from('<iq',raw,16)
    sn=n if fi==0 else ext[fi-1]['path'].split('/')[-1]
    info=script_map.get((sn,pi)); cls=info['cl'] if info else None
    if info: counts[cls]+=1
    else: unknown[f"{sn}/{pi}"]+=1
    has_build=any(k['name']=='_buildCondition' for k in layouts[o['typeid']])
    if not has_build and not suspicious(info):continue
    owner=struct.unpack_from('<q',raw,4)[0]
    h=hierarchy(owner)
    row={'file':n,'id':str(o['id']), 'hierarchy':h, 'script':info, 'pointer':{'file':sn,'id':str(pi)},'enabled':raw[12]}
    if has_build:
     v=helper.decode(raw,layouts[o['typeid']])
     row['value']={k:v.get(k) for k in ('_buildCondition','_sideType','_category','_modes','_commonAbilities','_defaultModeIndex','_traitAbility') if k in v}
     result['roots'].append(row)
    elif suspicious(info):
     result['candidates'].append(row)
  result['scripts']=dict(counts);result['unresolved']=dict(unknown)
 except Exception as e:result['errors'].append(repr(e))
 return result

results=[]
for src in (base,upd):
 for glob in ('charpack/*.ab','pkgrps/btl_pfb_tokens_*.ab','battle/prefabs/levelprefabs/**/*.ab'):
  files=sorted(src.glob(glob))
  summary=collections.Counter()
  with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
   for row in ex.map(scan,files):
    results.append(row)
    summary['roots']+=len(row['roots']);summary['candidates']+=len(row['candidates']);summary['errors']+=len(row['errors'])
  print(src.name,glob,len(files),summary,flush=True)
  pathlib.Path(sys.argv[1]).write_text(json.dumps({'scriptSource':str(p),'scriptSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'results':results},ensure_ascii=False,indent=2))
