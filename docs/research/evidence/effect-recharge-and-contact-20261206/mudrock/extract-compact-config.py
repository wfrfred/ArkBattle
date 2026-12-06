"""Extract current Mudrock talent components and the exact equal base/hot Holder entries."""
import argparse,hashlib,importlib.util,json,sys
from pathlib import Path
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import bundle,serialized,Reader
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--game',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
a=p.parse_args()
base=a.game/'Arknights_Data/StreamingAssets/AB/Windows'
hot=a.game/'Arknights_Data/PersistentData/Bundles'
sources={
 'character':base/'charpack/char_311_mudrok.19df37.ab',
 'baseHolder':base/'config/buff_template_holder.53b453.ab',
 'hotHolder':hot/'config/buff_template_holder.cb7c54.ab',
 'characterTable':ROOT/'assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json',
 'equipmentTable':ROOT/'assets/arknights-game-data/zh_CN/gamedata/excel/battle_equip_table.json',
 'priorComponentIdentity':ROOT/'docs/research/evidence/targeting-selector-followup-20261129/mudrock-character.json'
}
src={k:fingerprint(v) for k,v in sources.items()}
assert src['character']['sha256']=='ce39d2d697ea1d335be3a57c08e793cb2c43f00bbc596e238f7f43abfd68cb38'
assert src['baseHolder']['sha256']=='68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d'
assert src['hotHolder']['sha256']=='8307c1a6242d448dbd2c86ed1206af1d7bc692be920ab3a83ee8c89e5668d073'
def module(name, path):
 spec=importlib.util.spec_from_file_location(name,path)
 m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
char_helper_path=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
holder_helper_path=ROOT/'docs/research/evidence/attack-addon-order-20261102/content/decode_content.py'
char_helper=module('char_reader',char_helper_path)
holder_helper=module('holder_reader',holder_helper_path)
prev=json.load(sources['priorComponentIdentity'].open())['result']['components']
char_cab='CAB-d0d07c59305464049e780ccb732095f7'
char_data=dict(bundle(sources['character'])[0])[char_cab]
state=serialized(char_data)
layouts,externals=char_helper.helper.trees(char_data)
names,transforms={},{}
for obj in state['objects']:
 raw=char_data[obj['start']:obj['start']+obj['size']]
 if obj['classid']==1:
  r=Reader(raw);r.read(r.val('i')*12);r.val('i');names[obj['id']]=r.string()
 elif obj['classid']==4:
  d=char_helper.decode(raw,layouts[obj['typeid']])
  transforms[obj['id']]=(d['common:374']['m_PathID'],d['m_Father']['m_PathID'])
by_owner={owner:tid for tid,(owner,_) in transforms.items()}
components=[]
for i in (3841855953088106672,4005481957556965552):
 obj=next(o for o in state['objects'] if o['id']==i)
 raw=char_data[obj['start']:obj['start']+obj['size']]
 d=char_helper.decode(raw,layouts[obj['typeid']]);ptr=d['common:490']
 script_file=char_cab if ptr['m_FileID']==0 else externals[ptr['m_FileID']-1]['path'].split('/')[-1]
 old=next(o for o in prev if int(o['pathId'])==i)
 h=hashlib.sha256(raw).hexdigest()
 assert ptr==old['scriptPPtr'] and script_file==old['scriptFile'] and h==old['objectSha256']
 hierarchy=[];tid=by_owner[int.from_bytes(raw[4:12],'little',signed=True)]
 while tid:
  owner,tid=transforms[tid];hierarchy.append(names[owner])
 hierarchy.reverse()
 components.append(dict(file=char_cab,pathId=str(i),hierarchy=hierarchy,objectSha256=h,scriptPPtr=ptr,scriptFile=script_file,script=old['script'],scriptIdentity='Prior decoded MonoScript PPtr, file and exact object fingerprint matched.',value={k:v for k,v in d.items() if not k.startswith('common:')}))
def read_holder(path):
 cab='CAB-7983df61b3ae63c96fb4e076fc3d80af';id=6070581171229484677
 d=dict(bundle(path)[0])[cab];obj=next(o for o in serialized(d)['objects'] if o['id']==id)
 raw=d[obj['start']:obj['start']+obj['size']]
 v=holder_helper.decode(raw,holder_helper.trees(d)[obj['typeid']]);selected=[]
 for index,t in enumerate(v['_templates']['Array']):
  if not t['templateKey'].startswith(('mudrok_t_1','mudrok_e_002_t_1')):continue
  t=dict(t);t['templateIndex']=index
  t['events']=[dict(event=e['key'],actions=json.loads(e['value']['SerializedState'])) for e in t.pop('eventToActions')['_items']['Array']]
  selected.append(t)
 return dict(file=cab,pathId=str(id),objectSha256=hashlib.sha256(raw).hexdigest(),templates=selected)
bh=read_holder(sources['baseHolder']);hh=read_holder(sources['hotHolder'])
assert bh['templates']==hh['templates'] and len(bh['templates'])==10
# One copy of exact equal selected entries, both full-source and holder-object identities.
templates=bh.pop('templates');hh.pop('templates')
char=json.load(sources['characterTable'].open())['char_311_mudrok']['talents'][0]['candidates']
equip=json.load(sources['equipmentTable'].open())['uniequip_002_mudrok']
equipmentCandidates=[dict(equipLevel=phase['equipLevel'],part=part) for phase in equip['phases'] for part in phase['parts'] if part['target']=='TALENT']
a.out.parent.mkdir(parents=True,exist_ok=True)
a.out.write_text(json.dumps(dict(provenance=dict(sources=src,helpers=[fingerprint(char_helper_path),fingerprint(holder_helper_path)],scope='Current installed static character and base/persistent Holder resources; table mirror separate; no runtime/XLua verification.'),result=dict(components=components,baseHolder=bh,hotHolder=hh,exactTemplatesEqual=True,templates=templates,characterTalentCandidates=char,xTalentParts=equipmentCandidates)),ensure_ascii=False,indent=2)+'\n')
