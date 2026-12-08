#!/usr/bin/env python3
"""Compare a selected configuration record with matching local bundles and tables."""
import argparse
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import bundle, serialized, script

spec = importlib.util.spec_from_file_location(
    'archived_decoder', ROOT / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py')
decoder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(decoder)


def project(value, expected):
    if isinstance(expected, dict):
        return {k: project(value[k], v) for k, v in expected.items()}
    if isinstance(expected, list):
        if len(value) != len(expected):
            raise ValueError('array length differs')
        return [project(v, e) for v, e in zip(value, expected)]
    return value


def verify(record, game):
    base = game / 'Arknights_Data/StreamingAssets/AB/Windows'
    script_index = {}
    for source in record['provenance']['bundles']:
        path = base / source['relative']
        if fingerprint(path)['sha256'] != source['sha256']:
            raise ValueError(f'Bundle fingerprint differs: {path}')
        selected = [r for r in record['result']['prefabs'] if r['bundle'] == source['relative']]
        for cab, data in bundle(path)[0]:
            if cab.endswith(('.resS', '.resource')):
                continue
            objs = {str(o['id']): o for o in serialized(data)['objects']}
            if cab == 'CAB-658d74aab777086fc32b93f385be999a':
                script_index.update({(cab, o['id']): script(o, data) for o in objs.values() if o['classid'] == 115})
            rows = [r for r in selected if r['file'] == cab]
            if not rows:
                continue
            layouts, externals = decoder.helper.trees(data)
            for row in rows:
                obj = objs[row['pathId']]
                raw = data[obj['start']:obj['start'] + obj['size']]
                value = decoder.decode(raw, layouts[obj['typeid']])
                pointer = value['common:490']
                script_file = cab if not pointer['m_FileID'] else externals[pointer['m_FileID'] - 1]['path'].split('/')[-1]
                if (pointer != row['script'] or script_file != row['scriptFile']
                        or project(value, row['value']) != row['value']):
                    raise ValueError(f'Object differs: {cab}/{row["pathId"]}')
                selected.remove(row)
        if selected:
            raise ValueError(f'Missing objects in {path}')
    for row in record['result']['prefabs']:
        key = row['scriptFile'], row['script']['m_PathID']
        if script_index.get(key) != row['monoScript']:
            raise ValueError(f'MonoScript differs: {key}')
    for table in record['result']['tables']:
        path = ROOT / table['path']
        if fingerprint(path)['sha256'] != table['sha256']:
            raise ValueError(f'Table fingerprint differs: {path}')
        value = json.loads(path.read_text())
        for select in table['selections']:
            node = value
            for key in select['path']:
                node = node[key]
            if project(node, select['value']) != select['value']:
                raise ValueError(f'Table selection differs: {select["path"]}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('record', type=Path)
    args = parser.parse_args()
    record = json.loads(args.record.read_text())
    verify(record, args.game)
    print(f'{args.record}: {len(record["result"]["prefabs"])} selected objects and table projections match')


if __name__ == '__main__':
    main()
