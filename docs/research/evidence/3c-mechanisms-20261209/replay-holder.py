#!/usr/bin/env python3
"""Re-read the six recorded Homebound holder templates by their recorded indices."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import bundle, serialized

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True, type=Path)
parser.add_argument('--out', required=True, type=Path)
args = parser.parse_args()
batch = Path(__file__).resolve().parent
if args.out.resolve().is_relative_to(batch):
    parser.error('--out must be outside historical batch')
record = json.loads((batch / 'homebound-holder.json').read_text())
source = record['provenance']['source']
path = args.game / source['path']
if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
    raise ValueError('Holder bundle fingerprint mismatch')
helper_path = ROOT / record['provenance']['reader']['path']
spec = importlib.util.spec_from_file_location('holder_reader', helper_path)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)
holder = record['result']['holder']
selected = None
for filename, data in bundle(path)[0]:
    if filename != holder['file']:
        continue
    for obj in serialized(data)['objects']:
        if obj['id'] != int(holder['pathId']):
            continue
        raw = data[obj['start']:obj['start'] + obj['size']]
        if hashlib.sha256(raw).hexdigest() != holder['objectSha256']:
            raise ValueError('Holder object fingerprint mismatch')
        templates = helper.decode(raw, helper.trees(data)[obj['typeid']])['_templates']['Array']
        selected = []
        for witness in record['result']['selectedTemplates']:
            index = witness['templateIndex']
            template = templates[index]
            events = [{'event': event['key'], 'actions': json.loads(event['value']['SerializedState'])}
                      for event in template['eventToActions']['_items']['Array']]
            selected.append(dict(templateIndex=index, templateKey=template['templateKey'],
                                 effectKey=template.get('effectKey'), events=events))
if selected != record['result']['selectedTemplates']:
    raise ValueError('Selected templates differ or are missing')
args.out.parent.mkdir(parents=True, exist_ok=True)
args.out.write_text(json.dumps({'holder': holder, 'selectedTemplates': selected}, ensure_ascii=False, indent=2) + '\n')
print(f'{len(selected)} selected holder templates matched')
