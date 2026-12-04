#!/usr/bin/env python3
"""Resolve only the current DamageScale and converted EP blackboard keys and 1.0 constant."""
import argparse, json, struct, sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import PE, fingerprint

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    dll=a.game/'GameAssembly.dll'
    meta=a.game/'Arknights_Data/il2cpp_data/Metadata/global-metadata.dat'
    pe=PE(dll)
    metadata=meta.read_bytes()
    table,table_size,data,data_size=struct.unpack_from('<IIII',metadata,8)
    literals=[]
    # Effective _isOneMinus true, _customKey empty; instruction's RIP ref is global usage slot
    ref=0x181173a5a+0x7bf4c36
    val,=pe.unpack('<Q',ref)
    assert val>>29==5 and val&1
    index=(val&0x1ffffffe)>>1
    assert (index+1)*8<=table_size
    length,offset=struct.unpack_from('<II',metadata,table+8*index)
    assert offset+length<=data_size
    literals.append(dict(instructionVA=hex(0x181173a53),usageSlotVA=hex(ref),
                         encodedUsage=hex(val),literalIndex=index,value=metadata[data+offset:data+offset+length].decode()))
    constant=0x181173a77+0x6044169
    raw=pe.read(constant,4)
    a.out.write_text(json.dumps(dict(provenance={'dll':fingerprint(dll),'metadata':fingerprint(meta)}, result={'literals':literals,'constant':{'instructionVA':hex(0x181173a6f),'address':hex(constant),'bytes':raw.hex(),'format':'<f','values':struct.unpack('<f',raw)}}),ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':
    main()
