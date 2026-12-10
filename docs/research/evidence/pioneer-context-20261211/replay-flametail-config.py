"""Verify the recorded Flametail objects and Holder programs against their source bundles."""
import argparse
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
BATCH = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle, serialized


def digest(data):
    return hashlib.sha256(data).hexdigest()


def decoder(relative, name):
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True, type=Path)
parser.add_argument('--out', required=True, type=Path)
args = parser.parse_args()
if args.out.resolve().is_relative_to(BATCH):
    parser.error('--out must be outside the archive')


def read_bundle(source):
    relative = Path(source['path']).parts
    path = args.game.joinpath(*relative[relative.index('Arknights_Data'):])
    if digest(path.read_bytes()) != source['sha256']:
        raise ValueError(f'Bundle fingerprint differs: {path}')
    return bundle(path)[0]


prefabs = json.loads((BATCH / 'flametail-prefabs.json').read_text())
reader = decoder('docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py', 'prefab_reader')
verified = []
for source in prefabs['provenance']['sources']:
    selected = {(r['file'], int(r['pathId'])): r for r in prefabs['result']
                if r['bundle'] == Path(source['path']).name}
    for filename, data in read_bundle(source):
        if not any(key[0] == filename for key in selected):
            continue
        layouts, externals = reader.helper.trees(data)
        for obj in serialized(data)['objects']:
            key = (filename, obj['id'])
            if key not in selected:
                continue
            old = selected.pop(key)
            raw = data[obj['start']:obj['start'] + obj['size']]
            decoded = reader.decode(raw, layouts[obj['typeid']])
            pointer = decoded['common:490']
            script_file = filename if pointer['m_FileID'] == 0 else externals[pointer['m_FileID']-1]['path'].split('/')[-1]
            if (digest(raw) != old['objectSha256'] or pointer != old['scriptPPtr']
                    or script_file != old['scriptFile'] or any(decoded[k] != v for k, v in old['value'].items())):
                raise ValueError(f'Prefab differs: {key}')
            verified.append(old['pathId'])
    if selected:
        raise ValueError(f'Missing components: {list(selected)}')

holder = json.loads((BATCH / 'flametail-holder.json').read_text())
reader = decoder('docs/research/evidence/attack-addon-order-20261102/content/decode_content.py', 'holder_reader')
record = holder['result']
indices = []
for filename, data in read_bundle(holder['provenance']['source']):
    if filename != record['file']:
        continue
    for obj in serialized(data)['objects']:
        if str(obj['id']) != record['pathId']:
            continue
        raw = data[obj['start']:obj['start'] + obj['size']]
        if digest(raw) != record['objectSha256']:
            raise ValueError('Holder object fingerprint differs')
        templates = reader.decode(raw, reader.trees(data)[obj['typeid']])['_templates']['Array']
        for old in record['rows']:
            template = templates[old['index']]
            fresh = {'index': old['index'], 'key': template['templateKey'],
                     'events': [{'event': e['key'], 'actions': json.loads(e['value']['SerializedState'])}
                                for e in template['eventToActions']['_items']['Array']]}
            if fresh != old:
                raise ValueError(f'Holder template differs: {old["index"]}')
            indices.append(old['index'])
if len(indices) != len(record['rows']):
    raise ValueError('Holder objects missing')
args.out.parent.mkdir(parents=True, exist_ok=True)
args.out.write_text(json.dumps({'verifiedPrefabPathIds': verified, 'verifiedHolderIndices': indices}, indent=2) + '\n')
print(f'{len(verified)} Prefab components and {len(indices)} Holder templates matched')
