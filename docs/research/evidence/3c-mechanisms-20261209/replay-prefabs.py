#!/usr/bin/env python3
"""Re-read only the historical CAB/PathIDs and projected fields, checking source hashes."""
import argparse
import hashlib
import importlib.util
import json
from collections import defaultdict
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle, serialized, script

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True, type=Path)
parser.add_argument('--out', required=True, type=Path)
args = parser.parse_args()
if Path.cwd() != ROOT:
    parser.error('run from repository root')
batch = Path(__file__).resolve().parent
if args.out.resolve().is_relative_to(batch):
    parser.error('--out must be outside the historical batch')
record = json.loads((batch / 'prefabs.json').read_text())
spec = importlib.util.spec_from_file_location(
    'archive_decoder', ROOT / record['provenance']['reader']['path'])
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
rows = defaultdict(dict)
for row in record['result']:
    rows[row['bundle']][(row['file'], int(row['pathId']))] = row
result = []
script_keys = {(row["scriptFile"], row["script"]["m_PathID"]) for row in record["result"]}
script_files = {filename for filename, _ in script_keys}
script_index = {}
for source in record['provenance']['sources']:
    relative = source['path']
    path = args.game / relative
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != source['sha256']:
        raise ValueError(f'Bundle fingerprint mismatch: {relative}')
    remaining = rows[relative].copy()
    for filename, data in bundle(path)[0]:
        if filename in script_files:
            for obj in serialized(data)["objects"]:
                key = (filename, obj["id"])
                if obj["classid"] == 115 and key in script_keys:
                    script_index[key] = script(obj, data)
        if not any(key[0] == filename for key in remaining):
            continue
        layouts, externals = reader.helper.trees(data)
        for obj in serialized(data)['objects']:
            key = (filename, obj['id'])
            if key not in remaining:
                continue
            old = remaining.pop(key)
            raw = data[obj['start']:obj['start'] + obj['size']]
            decoded = reader.decode(raw, layouts[obj['typeid']])
            pointer = decoded['common:490']
            script_file = (filename if pointer['m_FileID'] == 0
                           else externals[pointer['m_FileID'] - 1]['path'].split('/')[-1])
            fresh = {**old, 'value': {k: decoded[k] for k in old['value']},
                     'script': pointer, 'scriptFile': script_file}
            if fresh != old:
                raise ValueError(f'Selected fields differ: {relative} {key}')
            result.append(fresh)
    if remaining:
        raise ValueError(f'Missing CAB/PathID: {relative} {list(remaining)}')
for row in result:
    key = (row["scriptFile"], row["script"]["m_PathID"])
    if script_index.get(key) != row["monoScript"]:
        raise ValueError(f"MonoScript differs or missing: {key}")
args.out.parent.mkdir(parents=True, exist_ok=True)
args.out.write_text(json.dumps({'scope': 'Verified source, exact recorded fields, PPtrs and script class identities; hierarchy labels retained from archive.',
                                'result': result}, indent=2, ensure_ascii=False) + '\n')
print(f'{len(result)} selected components and {len(script_index)} MonoScript identities matched')
