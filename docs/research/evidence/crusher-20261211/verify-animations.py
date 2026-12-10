"""Verify recorded mapper, skeleton PPtrs and action times against the selected bundles."""
import argparse
import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True
batch = Path(__file__).resolve().parent
root = batch.parents[3]
sys.path.insert(0, str(root / '.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import Reader, bundle, serialized

spec = importlib.util.spec_from_file_location('extract_content', root / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py')
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', type=Path, required=True)
parser.add_argument('--decoder', type=Path, required=True)
args = parser.parse_args()
record = json.loads((batch / 'animations.json').read_text())
digest = lambda data: hashlib.sha256(data).hexdigest()
if digest(args.decoder.read_bytes()) != record['provenance']['decoder']['sha256']:
    raise ValueError('Spine decoder fingerprint differs')

js = 'import {readSkeleton} from ' + json.dumps(args.decoder.resolve().as_uri()) + """;
import fs from 'node:fs';
const s = readSkeleton(fs.readFileSync(0));
console.log(JSON.stringify(s.animations.filter(a => /attack|skill|start/i.test(a.name))
  .map(a => ({name:a.name,frames:Math.round(a.duration*30),
    events:a.events.map(e => [s.events[e.event].name,Math.round(e.time*30)])}))));
"""
for entry in record['result']:
    source = entry['source']
    original = Path(source['path']).parts
    path = args.game.joinpath(*original[original.index('Arknights_Data'):])
    if digest(path.read_bytes()) != source['sha256']:
        raise ValueError(f'Charart fingerprint differs: {path}')
    cabs = dict(bundle(path)[0])
    for file in {row['file'] for row in entry['mappers'] + entry['skeletons']}:
        data = cabs[file]
        layouts, _ = reader.helper.trees(data)
        objects = {str(o['id']): o for o in serialized(data)['objects']}
        def raw(key):
            o = objects[str(key)]
            return data[o['start']:o['start']+o['size']]
        def decode(key):
            return reader.decode(raw(key), layouts[objects[str(key)]['typeid']])
        for row in (r for r in entry['mappers'] if r['file'] == file):
            if digest(raw(row['pathId'])) != row['objectSha256']:
                raise ValueError(f'Mapper differs: {row["pathId"]}')
            mapper = decode(row['pathId'])
            actual = [a for a in mapper['_animations']['Array'] if any(k in a['animKey'].lower() for k in ('attack','skill','start'))]
            if actual != row['animations']:
                raise ValueError('Mapping differs')
            for b in (b for b in entry['bindings'] if b['file'] == file and b['mapper'] == row['pathId']):
                component = mapper['_' + b['side']]['skeleton']['m_PathID']
                asset = decode(component)['skeletonDataAsset']['m_PathID']
                skeleton = decode(asset)['skeletonJSON']['m_PathID']
                if list(map(str, (component,asset,skeleton))) != [b['component'],b['asset'],b['skeleton']]:
                    raise ValueError('Skeleton binding differs')
        for row in (r for r in entry['skeletons'] if r['file'] == file):
            src = Reader(raw(row['pathId']))
            src.string()
            payload = src.read(src.val('i'))
            actual = json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=payload))
            if digest(payload) != row['payloadSha256'] or actual != row['animations']:
                raise ValueError(f'Skeleton animation differs: {row["pathId"]}')
    print(f'{path.name}: mapper, bound skeletons and selected frames matched')
