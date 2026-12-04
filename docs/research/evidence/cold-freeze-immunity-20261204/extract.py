#!/usr/bin/env python3
"""Read selected cold/freeze Holder entries and pinned BuffDB mirror."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
TOOLS = ROOT / '.agents/skills/arkbattle-native-research/scripts'
TREE_READER = ROOT / 'docs/research/evidence/attack-addon-order-20261102/content/decode_content.py'
sys.path.insert(0, str(TOOLS))
from native import fingerprint
from unity_assets import bundle, serialized

HOLDER_SHA256 = '68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d'
BUFFDB_SHA256 = '836e1fa34398d7abcbbff7d044d7fc0e425bf628a71017c6dd05a96c4fbb79ec'
CAB = 'CAB-7983df61b3ae63c96fb4e076fc3d80af'
PATH_ID = 6070581171229484677
TEMPLATES = {'immune_common', 'e2c_cold', 'c2e_cold', 'c2e_freeze[double_cold]', 'c2e_freeze[holder]'}
DB_KEYS = {'e2c_cold', 'e2c_freeze', 'c2e_cold', 'c2e_cold[debuff]', 'c2e_freeze[holder]',
           'c2e_freeze[double_cold]', 'c2e_freeze[double_cold][freeze_key]', 'c2e_freeze',
           'resistable_abnormal_flag_anti'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--holder', type=Path, required=True)
    parser.add_argument('--buff-table', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    holder = fingerprint(args.holder)
    mirror = fingerprint(args.buff_table)
    assert holder['sha256'] == HOLDER_SHA256
    assert mirror['sha256'] == BUFFDB_SHA256
    spec = importlib.util.spec_from_file_location('tree_reader', TREE_READER)
    reader = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(reader)
    data = dict(bundle(args.holder)[0])[CAB]
    obj = next(item for item in serialized(data)['objects'] if item['id'] == PATH_ID)
    raw = data[obj['start']:obj['start'] + obj['size']]
    decoded = reader.decode(raw, reader.trees(data)[obj['typeid']])
    selected = []
    for index, template in enumerate(decoded['_templates']['Array']):
        if template['templateKey'] not in TEMPLATES:
            continue
        entry = dict(template)
        entry['templateIndex'] = index
        entry['events'] = [dict(event=e['key'], actions=json.loads(e['value']['SerializedState']))
                           for e in entry.pop('eventToActions')['_items']['Array']]
        selected.append(entry)
    assert {t['templateKey'] for t in selected} == TEMPLATES
    db = json.loads(args.buff_table.read_bytes())
    args.out.mkdir(parents=True, exist_ok=True)
    for name, output in [
        ('selected-templates.json', dict(
            provenance=dict(collectedOn='2026-12-04', source=holder,
                            script=fingerprint(Path(__file__)), treeReader=fingerprint(TREE_READER),
                            tools=[fingerprint(TOOLS / name) for name in ['assets.py', 'unity_assets.py']],
                            scope='Static installed Holder; no runtime or XLua verification.'),
            result=dict(file=CAB, pathId=str(PATH_ID), sha256=hashlib.sha256(raw).hexdigest(),
                        templates=selected))),
        ('buffdb-mirror.json', dict(
            provenance=dict(collectedOn='2026-12-04', source=mirror,
                            revision='17759cc8cdf37388414145d16262a3a06f3ab25e',
                            scope='Repository-pinned third-party mirror, not installed Holder.'),
            result={key: db[key] for key in sorted(DB_KEYS)}))
    ]:
        (args.out / name).write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
