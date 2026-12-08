#!/usr/bin/env python3
"""Verify recorded animation timing with the same byte-identical Spine decoder."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import Reader, bundle, serialized

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True, type=Path)
parser.add_argument('--spine-reader', required=True, type=Path)
args = parser.parse_args()
batch = Path(__file__).resolve().parent
record = json.loads((batch / 'timing.json').read_text())
def sha(data):
    return hashlib.sha256(data).hexdigest()
if sha(args.spine_reader.read_bytes()) != record['provenance']['decoder']['sha256']:
    raise ValueError('Spine reader fingerprint differs')
js = f'''import {{readSkeleton,animationTimes}} from {json.dumps(args.spine_reader.resolve().as_uri())};
import fs from "node:fs";
console.log(JSON.stringify(Object.fromEntries(Object.entries(animationTimes(readSkeleton(fs.readFileSync(0))))
  .map(([name,a])=>[name,{{durationFrames:Math.round(a.duration*30),eventFrames:a.hits.map(x=>Math.round(x*30))}}]))));
'''
matched = 0
for source in record['provenance']['sources']:
    path = args.game / source['path']
    if sha(path.read_bytes()) != source['sha256']:
        raise ValueError('Bundle fingerprint differs: ' + str(path))
    for filename, data in bundle(path)[0]:
        for row in record['result']:
            if row['bundle'] != source['path'] or row['file'] != filename:
                continue
            obj = next(o for o in serialized(data)['objects'] if o['id'] == int(row['pathId']))
            reader = Reader(data[obj['start']:obj['start'] + obj['size']])
            name = reader.string()
            payload = reader.read(reader.val('i'))
            if name != row['name'] or sha(payload) != row['payloadSha256']:
                raise ValueError('Skeleton identity differs')
            fresh = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], input=payload))
            if {k: fresh[k] for k in row['animations']} != row['animations']:
                raise ValueError('Animation timings differ')
            matched += 1
if matched != len(record['result']):
    raise ValueError('Some selected skeletons are missing')
print(f'{matched} selected animation objects matched')
