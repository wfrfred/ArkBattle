import argparse,json,struct,sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path.cwd()/'.agents/skills/arkbattle-native-research/scripts'))
from native import PE,fingerprint
p=argparse.ArgumentParser(description='Read the three selected native timer blackboard string usages.')
p.add_argument('--game',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
a=p.parse_args();game=a.game
pe=PE(game/'GameAssembly.dll');mp=game/'Arknights_Data/il2cpp_data/Metadata/global-metadata.dat';metadata=mp.read_bytes()
records,size,data,data_size=struct.unpack_from('<4I',metadata,8)
assert fingerprint(pe.path)['sha256']=='814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81'
assert fingerprint(mp)['sha256']=='b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084'
rows=[]
for instruction,va in [('0x1806c8873',0x188d2f180),('0x1806c88aa',0x188d6d788),('0x1806c891d',0x188c939b0)]:
 encoded=pe.unpack('<Q',va)[0]
 assert encoded>>29==5 and encoded&1
 index=(encoded&0x1fffffff)>>1
 assert index*8<size
 length,offset=struct.unpack_from('<II',metadata,records+index*8)
 assert offset+length<=data_size
 text=metadata[data+offset:data+offset+length].decode('utf-8')
 rows.append({'instruction':instruction,'slot':hex(va),'encodedUsage':hex(encoded),'literalIndex':index,'value':text})
a.out.parent.mkdir(parents=True,exist_ok=True)
a.out.write_text(json.dumps({'provenance':{'dll':fingerprint(pe.path),'metadata':fingerprint(mp),'script':fingerprint(Path(__file__))},'result':rows},indent=2))
print(rows)
