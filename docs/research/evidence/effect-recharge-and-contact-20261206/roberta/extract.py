# /// script
# requires-python = ">=3.11"
# dependencies = ["capstone==5.0.7"]
# ///
"""Extract Roberta machine aura contact, inventory and source-presence witnesses."""
import argparse
import bisect
import json
from pathlib import Path
import runpy
import sys
import capstone

sys.dont_write_bytecode = True
ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import Native, fingerprint
from unity_assets import bundle, serialized, script, Reader

SPANS = {
    95029: ((0x180fc4390,0x180fc4393),(0x180fc44ec,0x180fc4585)),
    95030: ((0x180fc49ee,0x180fc4b1c),(0x180fc4b63,0x180fc4bda),(0x180fc4cf3,0x180fc4d1b)),
    95034: ((0x180fc419e,0x180fc425f),),
    95035: ((0x180fc40ca,0x180fc410d),),
    95037: ((0x180fc6529,0x180fc65df),),
    95038: ((0x180fc66e9,0x180fc67a6),),
    95039: ((0x180fc60d8,0x180fc6123),),
    95040: ((0x180fc5670,0x180fc571d),),
    95041: ((0x180fc59b0,0x180fc5add),),
    95043: ((0x180fc5510,0x180fc55cc),),
    95065: ((0x180fcc7b6,0x180fcc7e4),(0x180fcc841,0x180fcc97e)),
    95066: ((0x180fcc558,0x180fcc5bc),),
    95067: ((0x180fcc608,0x180fcc668),),
    64495: ((0x18060af20,0x18060af30),(0x18060afa4,0x18060aff9),(0x18060b045,0x18060b054)),
    66544: ((0x1806b6310,0x1806b6331),),
    68193: ((0x18073bf46,0x18073bf8d),),
    78287: ((0x180abe20a,0x180abe244),),
    78073: ((0x180ac9bf4,0x180ac9c49),),
    67884: ((0x1807453cc,0x180745438),),
}
TYPES = {
    'Torappu.Battle.Abilities.AuraAbility': ['_buffs','_passiveBuffs','_selfOption','_removeBuffWhenTargetLeave','_removeBuffWhenAbilityDetached','_onlyAddBuffOnceForEachTarget','_targetValidator','_ignoreOwnerFakeDeath','m_targetMap','m_targetHashSet','m_colliders','m_eeHandler'],
    'Torappu.Battle.Abilities.AuraAbility/TargetMeta': ['buffIds'],
    'Torappu.Battle.Abilities.AuraAbility/TargetEnterExitHandler': ['m_invalidTarget','m_triggerTicker'],
    'Torappu.Battle.Ability': ['m_passiveBuffUids','<isAttached>k__BackingField'],
}
PREFAB_FIELDS = (
    '_removeBuffWhenTargetLeave','_removeBuffWhenAbilityDetached','_onlyAddBuffOnceForEachTarget',
    '_selfOption','_ignoreOwnerFakeDeath','_targetValidator','_buffs','_passiveBuffs',
)
PREFAB_IDS = (4422298484895836316,-8855635408115472228)
VALIDATOR_IDS = (-1872856329431291748,-8011785388127754084)
TEMPLATES = {'robrta_mach_t','robrta_mach_t[mode]','withdraw_target_as_dead_when_buff_finish','switch_mode_restart_fsm'}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    n=Native(a.game)
    cs=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_64)
    cs.detail=True
    methods={}
    for i,spans in SPANS.items():
        m=n.method(i)
        start=m['address']
        end=n.addresses[bisect.bisect_right(n.addresses,start)]
        assert all(start<=lo<=hi<end for lo,hi in spans),m['fullname']
        rows=[]
        for ins in cs.disasm(n.pe.read(start,end-start),start):
            if not any(lo<=ins.address<=hi for lo,hi in spans):
                continue
            row={'address':hex(ins.address),'bytes':ins.bytes.hex(),'mnemonic':ins.mnemonic,'operands':ins.op_str}
            if (ins.mnemonic=='call' or ins.group(capstone.CS_GRP_JUMP)) and ins.operands and ins.operands[0].type==capstone.x86.X86_OP_IMM:
                target=ins.operands[0].imm
                row['target']=hex(target)
                aliases=n.address_methods.get(target,[])
                if len(aliases)>8:
                    row['sharedAddressAliasCount']=len(aliases)
                else:
                    row['methods']=[n.method(j)['fullname'] for j in aliases]
            rows.append(row)
        assert rows and all(any(lo<=int(r['address'],16)<=hi for r in rows) for lo,hi in spans),m['fullname']
        methods[i]={**m,'selection':[[hex(lo),hex(hi)] for lo,hi in spans],'instructions':rows}
    types={}
    for t in n.types:
        name=n.typename(t['index'])
        if name in TYPES:
            types[name]={'fullname':name,'fields':[f for f in n.fields(t['index']) if f['name'] in TYPES[name]]}
    assert len(types)==len(TYPES)
    native={'collectedOn':'2026-12-06','provenance':{'scope':'Selected static native instructions from current PC client; not runtime XLua or Unity contact callback replay. Ranges inclusive by instruction start; addresses tied to fingerprints.','client':{'dll':fingerprint(n.pe.path),'metadata':fingerprint(n.metadata_path)},'tool':{'native':fingerprint(ROOT/'.agents/skills/arkbattle-native-research/scripts/native.py'),'script':fingerprint(Path(__file__)),'capstoneVersion':capstone.__version__}},'result':{'methods':methods,'types':types}}
    a.out.mkdir(parents=True,exist_ok=True)
    (a.out/'native.json').write_text(json.dumps(native,indent=2)+'\n')
    base=a.game/'Arknights_Data/StreamingAssets/AB/Windows'
    hot=a.game/'Arknights_Data/PersistentData/Bundles'
    prefab_path=base/'pkgrps/btl_pfb_tokens_0.d11d90.ab'
    script_path=base/'anon/76d3c22213155a6eeaed6d0e36b96036.bin'
    scripts={row['id']:script(row,data) for file,data in bundle(script_path)[0] if file=='CAB-658d74aab777086fc32b93f385be999a' for row in serialized(data)['objects'] if row['classid']==115}
    holder_paths=(base/'config/buff_template_holder.53b453.ab',hot/'config/buff_template_holder.cb7c54.ab')
    helper=ROOT/'docs/research/evidence/special-redeploy-failure-20261122/extract_prefab.py'
    decode=runpy.run_path(str(helper))
    result={}
    for file,data in bundle(prefab_path)[0]:
        if file!='CAB-f68700761ef4b9b267b0af89309727d6': continue
        objects={row['id']:row for row in serialized(data)['objects']}
        layouts,external=decode['trees'](data)
        def parsed(id):
            row=objects[id]
            return decode['decode'](data[row['start']:row['start']+row['size']],layouts[row['typeid']])
        for id in PREFAB_IDS:
            raw=parsed(id)
            fields={key:raw[key] for key in PREFAB_FIELDS}
            for key in ('_buffs','_passiveBuffs'):
                fields[key]=raw[key]['Array']
            assert scripts[raw['common:490']['m_PathID']]['name']=='AuraAbility'
            result[str(id)]={'serializedFile':file,'pathId':str(id),'enabled':raw['common:349'],'scriptReference':raw['common:490'],'scriptExternalFile':external[raw['common:490']['m_FileID']-1]['path'],'script':scripts[raw['common:490']['m_PathID']],'fields':fields}
        for id in VALIDATOR_IDS:
            raw=parsed(id)
            assert scripts[raw['common:490']['m_PathID']]['name']=='TargetRootTileValidator'
            result[str(id)]={'serializedFile':file,'pathId':str(id),'enabled':raw['common:349'],'script':scripts[raw['common:490']['m_PathID']],'fields':{'_targetOptions':raw['_targetOptions'],'_tileOptions':raw['_tileOptions']}}
    assert len(result)==4
    templates={}
    for path in holder_paths:
        templates[path.name]=decode['read_holder'](path,TEMPLATES)
    config={'collectedOn':'2026-12-06','provenance':{'scope':'Selected serialized fields and actual template event programs; base and downloaded holder distinguished. No content runtime replay.','prefab':fingerprint(prefab_path),'scriptBundle':fingerprint(script_path),'holders':[fingerprint(p) for p in holder_paths],'decoder':fingerprint(helper),'tool':fingerprint(Path(__file__))},'result':{'components':result,'templates':templates}}
    (a.out/'config.json').write_text(json.dumps(config,indent=2,ensure_ascii=False)+'\n')

if __name__=='__main__': main()
