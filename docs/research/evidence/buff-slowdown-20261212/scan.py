"""Run with PYTHONPATH pointing to the skill's scripts and capstone==5.0.7 installed."""
import sys, json, struct, bisect, pathlib, capstone, native

def scan(n):
    buff = n.types[n.method(66613)['declaringType']]
    assert n.typename(buff['index']) == 'Torappu.Battle.Buff'
    methods = [n.method(i) for i in range(buff['methodStart'],buff['methodStart']+buff['methodCount'])]
    fields = []
    for name, keys in {
        'Torappu.Battle.Buff': ('m_data','m_isStatusResistable','m_canSlowDown','ABFLAGS_IS_AUTO_STATUS_RESISTABLE','<abnormalFlagMask>k__BackingField','__Hotfix0__InitCanSlowDown'),
        'Torappu.BuffData': ('templateKey','statusResistable','attributes'),
        'Torappu.AttributeModifierData': ('abnormalFlags',),
        'Torappu.Battle.BuffConfig': None
    }.items():
        ix = next(t['index'] for t in n.types if n.typename(t['index'])==name)
        fields.extend(dict(declaringType=name,**f) for f in n.fields(ix) if (keys is None and not f['static']) or (keys and f['name'] in keys))
    enum = next(t['index'] for t in n.types if n.typename(t['index'])=='Torappu.BuffData/StatusResistable')
    values = {f['index']:f['name'] for f in n.fields(enum) if f['static']}
    defaults = [dict(name=values[f],index=f,offset=k,value=n.metadata[n.table(8)[0]+k]) for f,_,k in struct.iter_unpack('<iii',n.metadata[n.table(7)[0]:sum(n.table(7))]) if f in values]
    cs = capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_64)
    cs.detail=True
    hits=[]
    for method in methods:
        start=method['address']
        stop=n.addresses[bisect.bisect_right(n.addresses,start)]
        assert start and stop>start
        last=start
        for i in cs.disasm(n.pe.read(start,stop-start),start):
            last=i.address+i.size
            for op in i.operands:
                if op.type==capstone.x86.X86_OP_MEM and op.mem.disp<=0x1f6 and op.mem.disp+max(1,op.size)>0x1f5:
                    hits.append(dict(index=method['index'],fullname=method['fullname'],address=hex(i.address),bytes=i.bytes.hex(),mnemonic=i.mnemonic,operands=i.op_str))
        assert last==stop,(method['index'],hex(last),hex(stop))
    return dict(scope='Linear disassembly from each declared Buff method VA up to next known distinct method VA. Memory operands whose displacement and width cover +0x1f5 or +0x1f6. No alias tracking, external methods, separated funclets or XLua.',capstone=capstone.__version__,first=methods[0]['index'],last=methods[-1]['index'],count=len(methods),distinct=len({m['address'] for m in methods}),fields=fields,statusResistable=defaults,hits=hits)

if __name__=='__main__':
    n=native.Native(sys.argv[1])
    pathlib.Path(sys.argv[2]).write_text(json.dumps(dict(provenance=n.provenance(),result=scan(n)),ensure_ascii=False,indent=2)+'\n')
