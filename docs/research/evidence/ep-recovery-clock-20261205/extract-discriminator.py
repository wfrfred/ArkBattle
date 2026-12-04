#!/usr/bin/env python3
"""Resolve generic usage operands in Buff._InitIsEpBreakBuff, this client only."""
import argparse
import json
from pathlib import Path
import struct
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / '.agents/skills/arkbattle-native-research/scripts'))
from native import PE, fingerprint

a = argparse.ArgumentParser(description=__doc__)
a.add_argument('--game', type=Path, required=True)
a.add_argument('--out', type=Path, required=True)
args = a.parse_args()
dll = args.game / 'GameAssembly.dll'
meta = args.game / 'Arknights_Data/il2cpp_data/Metadata/global-metadata.dat'
prov = dict(dll=fingerprint(dll), metadata=fingerprint(meta))
assert prov['dll']['sha256'] == '814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81'
assert prov['metadata']['sha256'] == 'b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084'
p = PE(dll)
m = meta.read_bytes()
def tbl(i): return struct.unpack_from('<II', m, 8+i*8)
ss = tbl(2)[0]
mo = tbl(5)[0]
to, tsz = tbl(19)
fo = tbl(11)[0]
def st(i): return m[ss+i:m.index(0,ss+i)].decode()
def name(i):
    n, ns = struct.unpack_from('<ii', m, to+i*92)
    return st(ns)+'.'+st(n)
def method(i):
    a,b = struct.unpack_from('<ii',m,mo+32*i)
    return name(b)+'.'+st(a)
def typename(ptr):
    d,k = p.unpack('<QI',ptr)
    k = (k>>16)&255
    if k in (17,18): return name(d)
    if k == 14: return 'string'
    return f'{k}: {d:x}'
reg = 0x188008920
rc = p.unpack('<16Q', reg)
assert rc[3] == 0x187686520 and rc[9] == 0x18774bd90
out = []
for addr in (0x188d81018, 0x188d4eb70):
    usage = p.unpack('<Q',addr)[0]
    assert usage >> 29 == 6
    idx = (usage & 0x1fffffff)>>1
    md,ci,mi = p.unpack('<iii',rc[9]+idx*12)
    def inst(gi):
        if gi < 0: return None
        ptr = p.unpack('<Q',rc[3]+gi*8)[0]
        argc,argv = p.unpack('<QQ',ptr)
        return [typename(x) for x in p.unpack('<'+'Q'*argc,argv)]
    out.append(dict(usageAddress=hex(addr),usage=hex(usage),methodSpecIndex=idx,genericMethodDefinitionIndex=md,
                    method=method(md),classInstantiationIndex=ci,methodInstantiationIndex=mi,
                    classInstantiation=inst(ci),methodInstantiation=inst(mi)))
fields = []
i = 1232
assert name(i) == 'Torappu.EPBreakBuffData'
t = struct.unpack_from('<17i8H2I',m,to+i*92)
offs = p.unpack('<Q',rc[11]+i*8)[0]
for k in range(t[19]):
    f = struct.unpack_from('<iiI',m,fo+(t[8]+k)*12)
    fields.append(dict(name=st(f[0]),offset=hex(p.unpack('<i',offs+4*k)[0]),typeIndex=f[1]))
result = dict(registration=hex(reg),registrationWords=[hex(x) for x in rc],
              usages=out, dataType=name(i), fields=fields)
args.out.parent.mkdir(parents=True,exist_ok=True)
args.out.write_text(json.dumps(dict(provenance=prov,result=result),ensure_ascii=False,indent=2)+'\n')
