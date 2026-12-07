#!/usr/bin/env python3
"""Re-extract only Indigo's attack timing bindings and native root/child timing paths."""
import argparse
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
TOOLS = ROOT / '.agents/skills/arkbattle-native-research/scripts'
sys.path.insert(0, str(TOOLS))
from native import Native, fingerprint
from unity_assets import bundle, serialized, script

DECODER = ROOT / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec = importlib.util.spec_from_file_location('content_decoder', DECODER)
decoder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(decoder)

DLL = '814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81'
METADATA = 'b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084'
ROOT_ID = 3181639632952176130
CHAR = 'charpack/char_469_indigo.74c987.ab'
MONO = 'anon/76d3c22213155a6eeaed6d0e36b96036.bin'
METHODS = [93668, 93669, 93670, 93672, 93504, 93529, 93828, 93848, 93875, 94914, 94915, 94976, 94977, 94981, 95006]
BLOCKS = [0x180fc10bd, 0x180fc142e, 0x180f9cd5a, 0x180fcba98, 0x180fcd6f0, 0x180fcc384]
SCRIPT_IDS = {-1728498180122601643, -8619408293000841449}
TIMING_FIELDS = {'_animKey', '_chargeAnimKey', '_waitForAttackEvent', '_timeMode',
                 '_preDelay', '_maxAnimScale', '_waitForProjectileInvalid',
                 '_cooldownKey', '_waitForAnimEndWhenProjectileInvalid', '_useChargeableGroup', '_chargeAbility', '_projectileKey'}


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def extract_prefab(game):
    base = game / 'Arknights_Data/StreamingAssets/AB/Windows'
    rows = []
    for name, data in bundle(base / CHAR)[0]:
        if name.endswith(('.resS', '.resource')):
            continue
        objects = {obj['id']: obj for obj in serialized(data)['objects']}
        if ROOT_ID not in objects:
            continue
        layouts, externals = decoder.helper.trees(data)

        def select(path_id, keys):
            obj = objects[path_id]
            raw = data[obj['start']:obj['start'] + obj['size']]
            values = decoder.decode(raw, layouts[obj['typeid']])
            fields = {k: v for k, v in values.items() if k in keys}
            row = dict(serializedFile=name, pathId=str(path_id), objectSha256=hashlib.sha256(raw).hexdigest(),
                       scriptPointer=values.get('common:490'), fields=fields)
            rows.append(row)
            return fields

        root = select(ROOT_ID, {'_modes'})
        for pointer in root['_modes']['Array'][2:]:
            mode = select(pointer['m_PathID'], {'_attack'})
            attack = select(mode['_attack']['m_PathID'], TIMING_FIELDS)
            charge = attack['_chargeAbility']['m_PathID']
            if not any(row['pathId'] == str(charge) for row in rows):
                select(charge, TIMING_FIELDS)
        script_external = externals[0]
        break
    else:
        raise ValueError('Indigo root object missing')

    scripts = []
    for name, data in bundle(base / MONO)[0]:
        if name != script_external['path'].split('/')[-1]:
            continue
        for obj in serialized(data)['objects']:
            if obj['id'] in SCRIPT_IDS:
                scripts.append(dict(serializedFile=name, **script(obj, data)))
    if len(scripts) != 2:
        raise ValueError('Indigo MonoScript identities missing')

    return dict(provenance=dict(scope='Selected actual mode and attack/charge component fields, not full prefab.',
                                bundles=[fingerprint(base / CHAR), fingerprint(base / MONO)],
                                decoder=fingerprint(DECODER),
                                treeReader=fingerprint(decoder.HELPER)),
                result=dict(objects=rows, monoScriptExternal=script_external, monoScripts=scripts))


def trim_aliases(body):
    # Some shared addresses have thousands of metadata aliases unrelated to the selected paths.
    for ins in body['instructions']:
        if len(ins.get('methods', ())) > 10:
            ins['omittedMethodAliases'] = len(ins.pop('methods'))
    return body


def extract_native(game):
    native = Native(game)
    provenance = native.provenance()
    client = provenance['client']
    if (client['dll']['sha256'], client['metadata']['sha256']) != (DLL, METADATA):
        raise ValueError('Client fingerprint differs; relocate method and branch selectors first')

    types = []
    for index in [93668, 93504, 93848, 94915, 94978]:
        ti = native.method(index)['declaringType']
        t = native.types[ti]
        methods = [native.method(i) for i in range(t['methodStart'], t['methodStart'] + t['methodCount'])]
        fields = [f for f in native.fields(ti) if f['name'] in {
            '_chargeAbility', '_useChargeableGroup', '_animKey', '_preDelay',
            'm_preDelay', 'm_attackTime', 'm_animScale', 'm_spineAnimSpeed', '_waitForProjectileInvalid',
            '_waitForAnimEndWhenProjectileInvalid', 'm_cachedDuration', 'm_startTime',
        }]
        types.append(dict(typename=native.typename(ti), index=ti,
                          byvalTypeIndex=t['byvalTypeIndex'], parentIndex=t['parentIndex'],
                          fields=fields,
                          postDelaySlot=[m for m in methods if m['slot'] == 82],
                          declaredMethodNames=[m['fullname'] for m in methods]))

    return dict(provenance=dict(scope=provenance['scope'], client=client, tool=provenance['tool'],
                                selection='Selected methods and branch regions; unrelated large call-address alias lists omitted.'),
                result=dict(types=types,
                            methods=[trim_aliases(native.disassemble(i)) for i in METHODS],
                            expandedBlocks=[trim_aliases(native.disassemble_at(a)) for a in BLOCKS]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    write_json(args.out / 'prefab.json', extract_prefab(args.game))
    write_json(args.out / 'native.json', extract_native(args.game))


if __name__ == '__main__':
    main()
