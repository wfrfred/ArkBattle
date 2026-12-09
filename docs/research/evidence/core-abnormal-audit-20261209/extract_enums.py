"""Record current AbnormalFlag and AbnormalCombo integer metadata constants only."""
from pathlib import Path
import sys,json
sys.dont_write_bytecode=True
sys.path.insert(0,'.agents/skills/arkbattle-native-research/scripts')
from native import Native, fingerprint
n=Native(Path(sys.argv[1]))
defaults={r['fieldIndex']:r for r in n.records(7,'<iii','fieldIndex typeIndex dataIndex')}
start,_=n.table(8)
result={}
for t in n.types:
    if t['name'] not in ('AbnormalFlag','AbnormalCombo'):
        continue
    fields=[]
    for f in n.fields(t['index']):
        d=defaults.get(f['index'])
        if d is None:
            continue
        i=n.metadata[start+d['dataIndex']]
        assert i<0x80
        fields.append({'name':f['name'],'index':f['index'],'dataIndex':d['dataIndex'],'encodedByte':f'{i:02x}','value':(i>>1)^-(i&1)})
    result[t['name']]={'typeIndex':t['index'],'fields':fields}
assert set(result)=={'AbnormalFlag','AbnormalCombo'}
Path(sys.argv[2]).write_text(json.dumps({'provenance':{'scope':'Metadata constants only, no disassembly.','client':{'dll':fingerprint(n.pe.path),'metadata':fingerprint(n.metadata_path),'metadataVersion':n.version}},'result':result},indent=2)+'\n')
