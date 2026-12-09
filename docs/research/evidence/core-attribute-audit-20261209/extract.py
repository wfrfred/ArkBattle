#!/usr/bin/env python3
"""Re-extract enum integer defaults and the selected raw templates from fixed inputs."""
import argparse
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import Native, fingerprint

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    n = Native(args.game)
    expected = json.loads(Path(__file__).with_name('enum.json').read_text())
    provenance = n.provenance()
    for key in ('dll', 'metadata'):
        assert provenance['client'][key]['sha256'] == expected['provenance']['client'][key]['sha256'], key
    path = ROOT / 'docs/research/evidence/unit-audit-20261110/coordinates-numeric/extract.py'
    spec = importlib.util.spec_from_file_location('decoder', path)
    decoder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(decoder)
    owner = next(t for t in n.types if t['name'] == 'AttributeType' and t['namespace'] == 'Torappu')
    defaults = {r['fieldIndex']: r for r in n.records(7, '<iii', 'fieldIndex typeIndex dataIndex')}
    start, _ = n.table(8)
    values = []
    for field in n.fields(owner['index']):
        record = defaults.get(field['index'])
        if record is None or record['dataIndex'] < 0:
            continue
        at = start + record['dataIndex']
        encoded, end = decoder.cu32(n.metadata, at)
        values.append(dict(name=field['name'], value=(encoded >> 1) ^ -(encoded & 1),
                           defaultRecord=record, encodedHex=n.metadata[at:end].hex()))
    assert values == expected['result']
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / 'enum.json').write_text(json.dumps(dict(provenance=provenance, result=values), indent=2))
    historical = json.loads(Path(__file__).with_name('templates.json').read_text())
    source = ROOT / historical['provenance']['source']['path']
    current = fingerprint(source)
    assert current['sha256'] == historical['provenance']['source']['sha256']
    templates = json.loads(source.read_text())
    selected = {key: templates[key] for key in historical['result']}
    assert selected == historical['result']
    (args.out / 'templates.json').write_text(json.dumps(dict(provenance=current, result=selected), ensure_ascii=False, indent=2))
    print(f'{len(values)} enum members; {len(selected)} template selections match')

if __name__ == '__main__':
    main()
