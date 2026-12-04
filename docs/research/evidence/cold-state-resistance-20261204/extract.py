#!/usr/bin/env python3
"""Re-extract selected Tenaci evidence from historical inputs."""
import argparse
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
root = Path.cwd()
existing = HERE.parent / 'cold-freeze-immunity-20261204/extract.py'
spec = importlib.util.spec_from_file_location('existing', existing)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
spec = importlib.util.spec_from_file_location('tree_reader', m.TREE_READER)
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--game', required=True, type=Path)
p.add_argument('--out', required=True, type=Path)
args = p.parse_args()
if args.out.resolve().is_relative_to(HERE):
    p.error('write outside the evidence batch')
args.out.mkdir(parents=True, exist_ok=True)
ab = args.game / 'Arknights_Data/StreamingAssets/AB/Windows'

def read(name):
    return json.loads((HERE / name).read_text())

def save(name, evidence):
    (args.out / name).write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + '\n')

def source(name, path):
    evidence = read(name)
    assert m.fingerprint(path)['sha256'] == evidence['provenance']['source']['sha256']
    evidence['provenance']['source'] = m.fingerprint(path)
    data = dict(m.bundle(path)[0])[evidence['provenance']['cab']]
    objs = {o['id']: o for o in m.serialized(data)['objects']}
    trees = r.trees(data)

    def decode(i):
        o = objs[int(i)]
        return r.decode(data[o['start']:o['start'] + o['size']], trees[o['typeid']])
    return evidence, decode

name = 'tenaci-holder.json'
h, decode = source(name, ab / 'config/buff_template_holder.53b453.ab')
d = decode(h['provenance']['pathId'])
out = []
for t in h['result']:
    idx = t['templateIndex']
    entry = d['_templates']['Array'][idx]
    assert entry['templateKey'] == t['templateKey']
    out.append(dict(templateIndex=idx, templateKey=entry['templateKey'],
                    events=[dict(event=e['key'], actions=json.loads(e['value']['SerializedState']))
                            for e in entry['eventToActions']['_items']['Array']]))
assert out == h['result']
h['result'] = out
save(name, h)

name = 'tenaci-prefab.json'
h, decode = source(name, ab / 'battle/enm_pfb_35.954256.ab')
out = {i: decode(i) for i in h['result']}
assert out == h['result']
h['result'] = out
save(name, h)

name = 'tenaci-table.json'
h = read(name)
sources = h['provenance']['sources']
for s in sources:
    assert m.fingerprint(Path(s['path']))['sha256'] == s['sha256']
db, handbook = [json.loads(Path(s['path']).read_text()) for s in sources]
x = next(e for e in db['enemies'] if e['Key'] == 'enemy_8020_tenaci')
hand = handbook['enemyData']['enemy_8020_tenaci']
out = dict(description=hand['description'], abilityList=hand['abilityList'],
           levels=[dict(level=e['level'], prefabKey=e['enemyData']['prefabKey'],
                        talentBlackboard=e['enemyData']['talentBlackboard']) for e in x['Value']])
assert out == h['result']
h['result'] = out
save(name, h)
