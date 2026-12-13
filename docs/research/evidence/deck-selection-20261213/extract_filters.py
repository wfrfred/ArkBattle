from pathlib import Path
import importlib.util, json, sys, hashlib, argparse, subprocess
sys.dont_write_bytecode=True
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
import struct
from native import fingerprint, Native
from unity_assets import Reader,bundle,serialized
path=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
s=importlib.util.spec_from_file_location('existing',path); helper=importlib.util.module_from_spec(s); s.loader.exec_module(helper)
parser=argparse.ArgumentParser(); parser.add_argument('--game',type=Path,default=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'); parser.add_argument('--out',type=Path,required=True); args=parser.parse_args(); game=args.game
base=game/'Arknights_Data/StreamingAssets/AB/Windows'
wanted=['skchr_svash2_','svash2_equip','makiri_equip','char_496_wildmn','skchr_makiri_2']
entries=[next((base/'battle/prefabs').glob(f'[[]uc[]]{n}.*.ab')) for n in ['skills','equips']] + [next((base/'charpack').glob(f'{n}.*.ab')) for n in wanted if n.startswith('char_')]

selected=['wildmn_t_1','makiri_s_2','makiri_e_002[tr]','svash2_e_002[tr]','svash2_s_1[deck]','svash2_s_2','svash2_s_2[cost]','svash2_s_2[build_set]','svash2_s_3','svash2_s_3[sort_once]']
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
   value=helper.decode(raw,layouts[obj['typeid']])
   pointer=value['common:490']
   script_file=filename if pointer['m_FileID']==0 else externals[pointer['m_FileID']-1]['path'].split('/')[-1]
   v={k:v for k,v in value.items() if not k.startswith('common:')}
   buffs=[]
   for j,b in enumerate(v.get('_buffs',{}).get('Array',[])):
    if not isinstance(b,dict) or b.get('templateKey') not in selected:continue
    buffs.append(dict(index=j,**{k:b[k] for k in ('buffKey','templateKey','blackboard','disableOverride','overrideKey','independentCharacterSource','stripBlackboardParamsWithBuffKey')}))
   if buffs:
    rows.append(dict(bundle=str(path.relative_to(base)),file=filename,pathId=str(obj['id']),hierarchy=hierarchy,scriptFile=script_file,script=pointer,enabled=value.get('common:349'),objectSha256=hashlib.sha256(raw).hexdigest(),buffs=buffs))

assert len(rows)==11 and all(c['enabled'] for c in rows)
data=ROOT/'assets/arknights-game-data'
base=data/'zh_CN/gamedata'
def table(rel):
 p=base/rel
 inputs[rel]=fingerprint(p)
 return json.loads(p.read_text())
def pick(v,keys):
 return {k:v[k] for k in keys.split() if k in v}
chars=table('excel/character_table.json')
skills=table('excel/skill_table.json')
equip=table('excel/battle_equip_table.json')
buffs=table('battle/buff_template_data.json')
characters={k:dict(**pick(c,'name profession subProfessionId'),skills=[s['skillId'] for s in c['skills']]) for k,c in chars.items() if k in ['char_496_wildmn','char_4199_makiri','char_1045_svash2'] or k.startswith('token_10057_svash2_eagle')}
characters['char_496_wildmn']['talents']=chars['char_496_wildmn']['talents']
skillRows={}
for k in ['skchr_svash2_1','skchr_svash2_2','skchr_svash2_3','skchr_makiri_2']:
 levels=skills[k]['levels']
 skillRows[k]=dict(final=levels[-1]['blackboard'],cntPerLevel=[next((e['value'] for e in l['blackboard'] if e['key']=='cnt'),None) for l in levels])
equipRows={}
for k in ['uniequip_002_makiri','uniequip_002_svash2']:
 equipRows[k]=[dict(level=i+1,part=j,resKey=part['resKey'],candidates=part['addOrOverrideTalentDataBundle']['candidates']) for i,phase in enumerate(equip[k]['phases']) for j,part in enumerate(phase['parts']) if (part['resKey'] or '').endswith('_p1')]
def project(node):
 result={'$type':node['$type'].split(',')[0].split('+')[-1]}
 for k,v in node.items():
  if k=='$type' or v is None:continue
  if k=='_deckBuff':
   result[k]=pick(v,'lifeType affectInHand affectOutOfHand ignoreSpecialBuild')
   b=v['buff']
   result[k]['buff']=pick(b,'buffKey templateKey overrideType maxStackCnt')
   if b['attributes']['attributeModifiers']: result[k]['buff']['mods']=b['attributes']['attributeModifiers']
  elif k=='_buff':result[k]=pick(v,'buffKey templateKey blackboard stripBlackboardParamsWithBuffKey')
  elif isinstance(v,dict) and '$type' in v: result[k]=project(v)
  elif k in ('_succeedNodes','_failNodes'):result[k]=[project(a) for a in v]
  elif k in ('_deckSelector','_selectors','_selector','_rightSelector','_defaultSettings') or isinstance(v,(int,str,float)):result[k]=v
 return result
actions={k:[project(a) for a in buffs[k]['eventToActions']['ON_BUFF_START']] for k in selected}
args.out.mkdir(parents=True,exist_ok=True)
def save(name,obj):
 (args.out/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
save('config-filters.json',dict(collectedOn='2026-12-13',scope='Selected enabled component _buffs.Array entries, final skill blackboards and all level cnt, CSR-X _p1 parts, projected ON_BUFF_START actions by template (short type names; null and unrelated fields omitted).',tableRevision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=data,text=True).strip(),inputs=inputs,components=rows,characters=characters,skills=skillRows,equipment=equipRows,actions=actions))
n=Native(game)
p=n.provenance()
p['location'].pop('modules')
assert p['client']['dll']['sha256']=='814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81'
types=[]
for i in [10359,10352,10340,11779,11777,14368,14385,14360,14356,14387,14553,14554,4229,13932]:
 fs=[pick(f,'name typeName offset unboxedOffset') for f in n.fields(i) if not f['static'] and (i not in [10352,10340,11779,11777,4229] or f['name'] in ['m_cards','m_cardBuffs','profession','buildCnt','buffKey','disableOverride','overrideKey','independentCharacterSource'])]
 types.append(dict(typename=n.typename(i),fields=fs))
defaults={x['field']:x['data'] for x in n.records(7,'<iii','field type data')}
enums={}
for t in [39355,10312,10313]:
 enums[n.typename(t)]={}
 for f in n.fields(t)[1:]:
  pos=defaults[f['index']]
  raw=n.metadata[n.table(8)[0]+pos:n.table(8)[0]+pos+2]
  v=raw[0] if raw[0]<128 else int.from_bytes(raw,'big')&0x3fff
  assert not v&1 and raw[0]<192
  enums[n.typename(t)][f['name']]=[pos,raw[:1+(raw[0]>=128)].hex(),v>>1]
specBase=n.pe.unpack('<Q',n.registration+72)[0]
literals={}
specs={}
def resolve(addr):
 ref=n.pe.unpack('<Q',addr)[0]
 i=(ref&0x1ffffffe)>>1
 if ref>>29==5:
  size,off=struct.unpack_from('<II',n.metadata,n.table(0)[0]+8*i)
  literals[hex(addr)]=[hex(ref),i,n.metadata[n.table(1)[0]+off:n.table(1)[0]+off+size].decode()]
 elif ref>>29==6:
  spec=n.pe.unpack('<iii',specBase+i*12)
  specs[hex(addr)]=[hex(ref),i,spec,n.method(spec[0])['fullname']]
# Inclusive instruction VA ranges, grouped by entry and any additional PE .pdata regions.
windows={
 67689:'71eed0-71ef19 71ef52-71ef78 71ef8d-71ef9f 71efd1-71efee 71f016-71f01f 71f031-71f034 71f04c',
 80551:'b6dc6a-b6dc73 b6dc85-b6dc89',67254:'7110f0-71110b',
 67244:'6fad40 6fad64 6fada8 6fadd0-6fadd3 6fade2-6fae22',
 67241:'6fafb0 6fafc0-6fb011',67242:'6fb193 6fb1d7 6fb248-6fb2a7 6fb2d4-6fb2dd 6fb312-6fb32a 6fb360-6fb36e',
 67243:'6fb447 6fb514 6fb558 6fb5e9-6fb63e 6fb677-6fb67c 6fb6ab-6fb6ca 6fb700-6fb70f',
 67245:'6fb9e2-6fb9eb 6fb9fe-6fba4f 6fba85-6fba87',67246:'6fb8a4 6fb8de-6fb917',
 99790:'110fae4 110faf7 110fb4c 110fb5a-110fb60 110fb75-110fbaf',
 99851:'1106d27-1106d69 1106d7c-1106da0 1106db9-1106e01 1106e4c-1106e51',
 31799:'237c158-237c176',66613:'6c8b61-6c8b70 6c8bca',67565:'718870-718879',67427:'6fe1d5-6fe1ec',
 99830:'110ea58 110ea7b 110eaed 110eb54-110eb73 110eba6',100550:'117107b 117109e 1171110 117127f',
 99808:'110fee2-110fefc 110ff12-110ff1d 110ff6d-110ffa0 11100f9 111010f-1110118 1110188 11101ea-11101ee',
 100555:'1171755-117176f 1171785-1171792 11717dd-11717ef 1171821-1171830 11718ff 1171949-117194d',
 99906:'110ef13 110ef2f-110ef36 110ef4c 110efce-110efde 110f0d1 110f0e2-110f0ee 110f11f 110f157-110f17a 110f297-110f29b',
 99916:'1119807-1119829 111989c 11198da-11198fe',
 99918:'111a1b6 111a1d1-111a1d8 111a20a-111a20e 111a22a-111a241 111a264 111a2a4 111a2c0 111a32f 111a376 111a3ea-111a3f7 111a4e5-111a4f0',
 99919:'1119ad7 1119b58-1119b96 1119ba6-1119bd8 1119bee-1119c11 1119c3c 1119c6e 1119c7c-1119c8c 1119cbf 1119cf1 1119d0f 1119d29-1119d39 1119d52-1119d56 1119d93 1119dad-1119dc3 1119df7 1119e11-1119e1c 1119e4d 1119e7f 1119e9d 1119ed0 1119f03 1119f21',
 67318:'70aa9f-70aac8',66282:'6535f7 65379c',66283:'652fc7 65316c',67409:'6fcd59 6fcd67',67410:'6fce79 6fce87',67411:'6fbdcb-6fbde5 6fbe6d',
 66284:'65083b',67397:'6fc00f',67398:'6fbf24',67452:'71a14a-71a166 71a1a2',67453:'719fb3-719fdf 71a004',
 100559:'117b3d4-117b3db',66216:'668c10 668c35 668cd8-668ced 668d04 668d6f 668e1c',
 102644:'1209590 120963a-1209654 1209669 120967e 12096a9-12096bb',
 66755:'6ce05b',104171:'12998c2 129993a-129996e 12999ed',104170:'1298dcd-1298de9 1298df8-1298dfb',98441:'109546b',
 100122:'1151ab1-1151acb'
}
result=[]
for i,ranges in windows.items():
 m=n.method(i)
 record=dict(fullname=m['fullname'],methodIndex=i,address=hex(m['address']),parameters=[p['name'] for p in m['parameters']],returns=m['returnTypeName'],slot=m['slot'],selectedInstructions=[])
 v=n.disassemble(i)
 blocks=[]
 for interval in ranges.split():
  bounds=[n.pe.base+int(k,16) for k in interval.split('-')]
  while int(v['end'],16)<=bounds[0]:
   v=n.disassemble_at(int(v['end'],16))
  while True:
   if v['address'] not in blocks:blocks.append(v['address'])
   for ins in v['instructions']:
    if not bounds[0]<=int(ins['address'],16)<=bounds[-1]:continue
    names=ins.get('methods',[])
    label=' #'+str(n.address_methods[int(ins['target'],16)][0]) if len(names)==1 else ''
    record['selectedInstructions'].append((ins['address']+' '+ins['mnemonic']+' '+ins['operands']).rstrip()+label)
    if i in [67241,67242,67243,67244,67245,99808,99851,100555,66216,99919,102644,67411,67452,67453]:
     for addr in ins.get('ripReferences',[]): resolve(int(addr,16))
   if int(v['end'],16)>bounds[-1]:break
   v=n.disassemble_at(int(v['end'],16))
 record['regions']=blocks
 assert record['selectedInstructions'],i
 result.append(record)
shim=n.disassemble_at(0x180005610)
save('native-filters.json',dict(collectedOn='2026-12-13',provenance=p,scope='Selected instruction VAs and PE regions. # is a unique direct target metadata index. Enums are table 8 offset, compressed bytes and signed value. No XLua or runtime verification.',types=types,enums=enums,methodSpecBase=hex(specBase),methodSpecs=specs,literals=literals,slotDispatch=[a['address']+' '+a['mnemonic']+' '+a['operands'] for a in shim['instructions'] if int(a['address'],16)>=0x180005631],methods=result,signatures=[pick(n.method(i),'index fullname address slot') for i in [67359,67598,67361,67362,98442]]))
