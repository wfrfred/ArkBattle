#!/usr/bin/env python3
"""Re-read only archived component/field selectors, using existing Unity type-tree reader."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
SCRIPTS = ROOT / '.agents/skills/arkbattle-native-research/scripts'
sys.path.insert(0, str(SCRIPTS))
from native import fingerprint
from unity_assets import bundle, serialized, script

HELPER = ROOT / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec = importlib.util.spec_from_file_location('reader', HELPER)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


def extract(game, selectors):
    base = game / 'Arknights_Data/StreamingAssets/AB/Windows'
    results = []
    for rel in sorted({s['bundle'] for s in selectors}):
        path = base / rel
        chosen = {(s['file'], int(s['pathId'])): s for s in selectors if s['bundle'] == rel}
        objects = []
        for filename, data in bundle(path)[0]:
            if not any(f == filename for f, _ in chosen):
                continue
            layout, externals = helper.helper.trees(data)
            for obj in serialized(data)['objects']:
                sel = chosen.get((filename, obj['id']))
                if not sel:
                    continue
                raw = data[obj['start']:obj['start'] + obj['size']]
                value = helper.decode(raw, layout[obj['typeid']])
                ptr = value['common:490']
                script_file = filename if ptr['m_FileID'] == 0 else externals[ptr['m_FileID'] - 1]['path'].split('/')[-1]
                objects.append({**sel, 'objectSha256': hashlib.sha256(raw).hexdigest(),
                                'scriptFile': script_file, 'script': ptr,
                                'value': {key: value[key] for key in sel['fields']}})
        if len(objects) != len(chosen):
            raise ValueError(f'{path}: selected {len(chosen)}, found {len(objects)}')
        results.append({'source': fingerprint(path), 'objects': objects})
    return {'reader': fingerprint(HELPER), 'result': results}


def read_scripts(game, result, relative):
    wanted = {(obj['scriptFile'], obj['script']['m_PathID'])
              for row in result for obj in row['objects']}
    source = game / 'Arknights_Data/StreamingAssets/AB/Windows' / relative
    found = {}
    for cab, data in bundle(source)[0]:
        if not any(key[0] == cab for key in wanted):
            continue
        for obj in serialized(data)['objects']:
            key = (cab, obj['id'])
            if key in wanted:
                if obj['classid'] != 115:
                    raise ValueError(f'Expected MonoScript: {key}')
                found[key] = script(obj, data)
    if set(found) != wanted:
        raise ValueError(f'Missing MonoScripts: {wanted - set(found)}')
    return {'source': {**fingerprint(source), 'relative': relative},
            'scripts': [{'file': cab, 'monoScript': value}
                        for (cab, _), value in sorted(found.items())]}


def verify(recorded, result):
    for old, new in zip(recorded['result'], result['result'], strict=True):
        if old['source']['sha256'] != new['source']['sha256'] or old['objects'] != new['objects']:
            raise ValueError(f'Prefab selection differs: {old["source"]["path"]}')
    old, new = recorded['scriptMapping'], result['scriptMapping']
    if old['source']['sha256'] != new['source']['sha256'] or old['scripts'] != new['scripts']:
        raise ValueError('MonoScript source or mapping differs')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    args = p.parse_args()
    recorded = json.loads((Path(__file__).parent / 'prefab-selection.json').read_text())
    selectors = [{k: obj[k] for k in ('topic', 'bundle', 'file', 'pathId', 'hierarchy', 'fields')}
                 for row in recorded['result'] for obj in row['objects']]
    result = extract(args.game, selectors)
    result['scriptMapping'] = read_scripts(args.game, result['result'],
                                           recorded['scriptMapping']['source']['relative'])
    verify(recorded, result)
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(sum(len(r['objects']) for r in result['result']))


if __name__ == '__main__':
    main()
