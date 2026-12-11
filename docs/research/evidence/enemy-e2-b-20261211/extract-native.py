import json,sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native
g=Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
n=Native(g)
types=['Torappu.Battle.Action.Nodes/BleedingDamagePerSec','Torappu.Battle.Action.Nodes/BleedingDamageIncreasingReset','Torappu.Battle.Action.Nodes/HpRatioTrigger']
res=[];ids=[]
for t in n.types:
 fullname=n.typename(t['index'])
 if fullname not in types:continue
 methods=[n.method(i) for i in range(t['methodStart'],t['methodStart']+t['methodCount'])]
 res.append(dict(t,fullname=fullname,fields=n.fields(t['index']),methods=methods))
 ids.extend(m['index'] for m in methods if m['fullname'].endswith('.Execute') and m['address'])
(out/'native-types.json').write_text(json.dumps(dict(provenance=n.provenance(),result=res),indent=2))
(out/'native-bodies.json').write_text(json.dumps(dict(provenance=n.provenance(),result=[n.disassemble(i) for i in ids]),indent=2))
print(ids,flush=True)
fragments=[]
for a,end in [(0x18116d4eb,0x18116d9bd),(0x181200aaa,0x181200e27)]:
 while a<end:
  d=n.disassemble_at(a,end-a);fragments.append(d);a=int(d['end'],16)
(out/'native-fragments.json').write_text(json.dumps(dict(provenance=n.provenance(),result=fragments),indent=2))

bodies=json.loads((out/'native-bodies.json').read_text())['result']
lits=n.records(0,'<II','length dataIndex');start,_=n.table(1)
refs=[];callees={}
for body in bodies+fragments:
 for ins in body['instructions']:
  for ref in ins.get('ripReferences',[]):
   addr=int(ref,16)
   try:
    encoded=n.pe.unpack('<Q',addr)[0]
    kind=(encoded>>29)&7;index=(encoded&0x1ffffffe)>>1
    if encoded>>32 or kind!=5 or index>=len(lits):continue
    row=lits[index];begin=start+row['dataIndex']
    refs.append({'instruction':ins['address'],'slot':ref,'text':n.metadata[begin:begin+row['length']].decode('utf-8')})
   except (StopIteration,ValueError):continue
(out/'native-literals.json').write_text(json.dumps(dict(provenance=n.provenance(),result=refs),ensure_ascii=False,indent=2))
wanted=[0x18074ab90,0x1806d0ad0,0x1848d1350,0x186a59ed0,0x186a5bd90,0x186a5d940,0x186a5a070,0x186a42ca0,0x186a43e10,0x1807485d0,0x186a42ec0,0x182379fb0,0x182379e60,0x1823789e0,0x180b6cf30]
sel=[{'address':hex(addr),'aliases':[n.method(i) for i in n.address_methods.get(addr,[])][:5]} for addr in wanted]
vals=[{'instruction':ins['address'],'address':ref,'float':n.pe.unpack('<f',int(ref,16))[0]} for body in bodies+fragments for ins in body['instructions'] if ins['mnemonic']=='movss' for ref in ins.get('ripReferences',[])]
(out/'native-callees.json').write_text(json.dumps(dict(provenance=n.provenance(),result=sel,constants=vals),indent=2))
