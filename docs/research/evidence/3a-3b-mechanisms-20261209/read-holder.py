#!/usr/bin/env python3
"""Read only recorded template indices from the installed holder."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import bundle, serialized

HELPER = ROOT / 'docs/research/evidence/attack-addon-order-20261102/content/decode_content.py'
spec = importlib.util.spec_from_file_location('holder_reader', HELPER)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    records = json.loads((Path(__file__).parent / 'holder-selection.json').read_text())['result']
    locations = {(r['holder']['file'], int(r['holder']['pathId'])) for r in records}
    assert len(locations) == 1
    filename, path_id = locations.pop()
    selected = {t['templateIndex']: t['templateKey'] for r in records for t in r['selectedTemplates']}
    source_rel = records[0]['provenance']['source']['path'].split('/Arknights_Data/')[1]
    source = args.game / 'Arknights_Data' / source_rel
    for name, data in bundle(source)[0]:
        if name != filename:
            continue
        for obj in serialized(data)['objects']:
            if obj['id'] != path_id:
                continue
            raw = data[obj['start']:obj['start'] + obj['size']]
            value = helper.decode(raw, helper.trees(data)[obj['typeid']])
            templates = value['_templates']['Array']
            entries = []
            for index, key in sorted(selected.items()):
                t = templates[index]
                if t['templateKey'] != key:
                    raise ValueError(f'{index}: expected {key}, found {t["templateKey"]}')
                events = [{'event': e['key'], 'actions': json.loads(e['value']['SerializedState'])}
                          for e in t['eventToActions']['_items']['Array']]
                entries.append(dict(templateIndex=index, templateKey=key, effectKey=t.get('effectKey'), events=events))
            result = dict(source=fingerprint(source), reader=fingerprint(HELPER),
                          holder=dict(file=filename, pathId=str(path_id), objectSha256=hashlib.sha256(raw).hexdigest()),
                          selectedTemplates=entries)
            args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
            print(len(entries))
            return
    raise ValueError('Archived holder object not found')


if __name__ == '__main__':
    main()
