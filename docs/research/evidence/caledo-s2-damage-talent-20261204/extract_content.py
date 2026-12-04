#!/usr/bin/env python3
"""Select the actual Caleido S2 and talent binding plus installed Holder programs."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
TOOLS = ROOT / '.agents/skills/arkbattle-native-research/scripts'
sys.path.insert(0, str(TOOLS))
from native import fingerprint
from unity_assets import Reader, bundle, serialized
HELPER = ROOT / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec = importlib.util.spec_from_file_location('helper', HELPER)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

SELECTION = {
    'charpack/char_4169_caledo.*.ab': 'char_4169_caledo',
    'battle/prefabs/[[]uc]skills.*.ab': 'skchr_caledo_2',
}
KEYS = ('caledo_s_2[damage_convert]', 'caledo_t_1')

def get_only(base, pattern):
    matches = list(base.glob(pattern))
    assert len(matches) == 1, matches
    return matches[0]

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game', required=True, type=Path)
    p.add_argument('--out', required=True, type=Path)
    a = p.parse_args()
    base = a.game / 'Arknights_Data/StreamingAssets/AB/Windows'
    sources, components, templates = [], [], []
    for pattern, root in SELECTION.items():
        path = get_only(base, pattern)
        sources.append(fingerprint(path))
        for fn, data in bundle(path)[0]:
            if fn.endswith(('.resS', '.resource')):
                continue
            layouts, externals = helper.helper.trees(data)
            objs = serialized(data)['objects']
            names, transforms = {}, {}
            for obj in objs:
                raw = data[obj['start']:obj['start'] + obj['size']]
                if obj['classid'] == 1:
                    r = Reader(raw)
                    r.read(r.val('i') * 12)
                    r.val('i')
                    names[obj['id']] = r.string()
                elif obj['classid'] == 4:
                    v = helper.decode(raw, layouts[obj['typeid']])
                    transforms[obj['id']] = (v['common:374']['m_PathID'], v['m_Father']['m_PathID'])
            by_owner = {owner: tid for tid, (owner, _) in transforms.items()}
            for obj in objs:
                if obj['classid'] != 114:
                    continue
                raw = data[obj['start']:obj['start']+obj['size']]
                if not any(key.encode() in raw for key in KEYS):
                    continue
                owner = int.from_bytes(raw[4:12], 'little', signed=True)
                tid, hierarchy = by_owner.get(owner), []
                while tid:
                    go, tid = transforms[tid]
                    hierarchy.append(names[go])
                hierarchy.reverse()
                if not hierarchy or hierarchy[0] != root:
                    continue
                v = helper.decode(raw, layouts[obj['typeid']])
                ptr = v['common:490']
                component = dict(file=fn, pathId=str(obj['id']), hierarchy=hierarchy,
                                 objectSha256=hashlib.sha256(raw).hexdigest(), scriptPPtr=ptr,
                                 scriptFile=fn if ptr['m_FileID'] == 0 else externals[ptr['m_FileID']-1]['path'],
                                 value={k:x for k,x in v.items() if not k.startswith('common:')})
                components.append(component)
    path = get_only(base, 'config/buff_template_holder.*.ab')
    sources.append(fingerprint(path))
    for fn, data in bundle(path)[0]:
        if fn.endswith(('.resS', '.resource')):
            continue
        layouts, _ = helper.helper.trees(data)
        for obj in serialized(data)['objects']:
            raw = data[obj['start']:obj['start']+obj['size']]
            if obj['classid'] != 114 or not all(key.encode() in raw for key in KEYS):
                continue
            holder = helper.decode(raw, layouts[obj['typeid']])
            for i,t in enumerate(holder['_templates']['Array']):
                if t['templateKey'] not in KEYS:
                    continue
                t = dict(t, templateIndex=i, file=fn, pathId=str(obj['id']),
                         objectSha256=hashlib.sha256(raw).hexdigest())
                t['events'] = [{'event': e['key'], 'actions': json.loads(e['value']['SerializedState'])}
                               for e in t.pop('eventToActions')['_items']['Array']]
                templates.append(t)
    assert len(components) == 2, len(components)
    assert {t['templateKey'] for t in templates} == set(KEYS)
    result = dict(components=components, templates=templates)
    a.out.write_text(json.dumps({'provenance': {'collectedOn':'2026-12-04',
                      'extractor': fingerprint(Path(__file__)), 'decoder': fingerprint(HELPER),
                      'sources': sources, 'selection':SELECTION, 'templateKeys':KEYS},
                      'result':result}, ensure_ascii=False, indent=2)+'\n')
    print(len(components), len(templates))
if __name__ == '__main__':
    main()
