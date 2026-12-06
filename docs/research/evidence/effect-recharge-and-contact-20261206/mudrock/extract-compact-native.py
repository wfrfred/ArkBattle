"""Re-read only selected native branches needed for Mudrock recharge and enabled-count semantics."""
import argparse, json, sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path.cwd()/'.agents/skills/arkbattle-native-research/scripts'))
from native import Native
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--game',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
a=p.parse_args()
n=Native(a.game)
# Explicit inclusive-to-exclusive address ranges from this DLL; use the current method identity and validate client hash first.
prov=n.provenance()
assert prov['client']['dll']['sha256']=='814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81'
assert prov['client']['metadata']['sha256']=='b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084'
selection={
 66613:[(0x1806c8200,0x1806c8287),(0x1806c8801,0x1806c899d)],
 66771:[(0x1806cecaa,0x1806cee2b)],
 102638:[(0x181215ed2,0x181215fae),(0x181215fae,0x18121600c)],
 68104:[(0x180737c1e,0x180737c53)],
 66862:[(0x1806f0bdd,0x1806f0c3a),(0x1806f0c79,0x1806f0c8b)],
 66855:[(0x1806d7b11,0x1806d7b47)],
 66644:[(0x1806c70ea,0x1806c7113)],
 66645:[(0x1806c4a65,0x1806c4aa4)],
 66889:[(0x1806f2ab0,0x1806f2adb)],
 99495:[(0x1810ff813,0x1810ff879)],
 68087:[(0x18073f6e5,0x18073f739)],
 75457:[(0x1809dd020,0x1809dd08a)],
 31799:[]
}
# Read the containing PE ranges and select whole instruction records by address, not arbitrary offsets.
method_rows=[]
for i,ranges in selection.items():
 d=n.method(i)
 if not ranges: ranges=[(d['address'],int(n.disassemble(i)['end'],16))]
 ranges_out=[]
 for start,end in ranges:
  body=n.disassemble_at(start,max_bytes=end-start)
  ranges_out.append(body)
 method_rows.append({'method':d,'selection':[[hex(start),hex(end)] for start,end in ranges],'branches':ranges_out})
fields={}
for t in n.types:
 name=n.typename(t['index'])
 if name not in ['Torappu.Battle.Buff','Torappu.BuffData','Torappu.Battle.Action.Nodes/FilterByBuffStackCount','Torappu.Battle.Action.Nodes/FinishBuffsById']:continue
 fields[name]=[f for f in n.fields(t['index']) if not f['static']]
a.out.parent.mkdir(parents=True,exist_ok=True)
a.out.write_text(json.dumps(dict(provenance=prov,result=dict(methods=method_rows,fields=fields)),ensure_ascii=False,indent=2)+'\n')
