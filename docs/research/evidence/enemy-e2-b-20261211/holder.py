#!/usr/bin/env python3
import sys,pathlib,json,glob,importlib.util,re,hashlib,argparse
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd();sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle,serialized
from native import fingerprint
spec=importlib.util.spec_from_file_location('helper',ROOT/'docs/research/evidence/attack-addon-order-20261102/content/decode_content.py'); h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
BASE=pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights/Arknights_Data/StreamingAssets/AB/Windows'
def walk(x):
 if isinstance(x,dict):
  yield x
  for k,v in x.items():
   if k=='SerializedState' and isinstance(v,str):
    try:yield from walk(json.loads(v))
    except ValueError:pass
   else:yield from walk(v)
 elif isinstance(x,list):
  for v in x:yield from walk(v)
def main():
 p=argparse.ArgumentParser();p.add_argument('--scan',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--source',type=pathlib.Path);p.add_argument('--key',action='append',default=[]);a=p.parse_args();src=a.source or next((BASE/'config').glob('buff_template_holder.*.ab')); rows=[];keys=set(a.key)
 for f in a.scan.glob('*.json'):
  for r in json.load(open(f)).get('rows',[]):
   for v in walk(r['value']):
    if 'templateKey' in v and isinstance(v['templateKey'],str):keys.add(v['templateKey'])
 initial=sorted(keys);holder=None; templates={}
 for fn,data in bundle(src)[0]:
  if fn.endswith(('.resS','.resource')):continue
  state=serialized(data);layouts=h.trees(data)
  for obj in state['objects']:
   if obj['id']!=6070581171229484677:continue
   raw=data[obj['start']:obj['start']+obj['size']];holder={'file':fn,'pathId':str(obj['id']),'objectSha256':hashlib.sha256(raw).hexdigest()};value=h.decode(raw,layouts[obj['typeid']]);
   for i,t in enumerate(value['_templates']['Array']):
    v=dict(t);v['templateIndex']=i;v['events']=[{'event':e['key'],'actions':json.loads(e['value']['SerializedState'])} for e in v.pop('eventToActions')['_items']['Array']];templates[v['templateKey']]=v
 seen=set(); missing=set()
 while keys:
  k=keys.pop();
  if k in seen:continue
  seen.add(k)
  if k not in templates:missing.add(k);continue
  v=templates[k];rows.append(v)
  for z in walk(v):
   for attr,s in z.items():
    if isinstance(s,str) and s in templates and s not in seen:keys.add(s)
 payload={'source':fingerprint(src),'holder':holder,'initialKeys':initial,'missing':sorted(missing),'templates':sorted(rows,key=lambda t:t['templateKey'])}
 a.out.write_text(json.dumps(payload,ensure_ascii=False,indent=2));print(len(initial),len(rows),sorted(missing))
if __name__=='__main__':main()
