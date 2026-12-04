#!/usr/bin/env python3
"""Project current installed Fire/Dark/Anger clocks and selected mirror policies."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
TOOLS = ROOT / '.agents/skills/arkbattle-native-research/scripts'
TREE_READER = ROOT / 'docs/research/evidence/attack-addon-order-20261102/content/decode_content.py'
sys.path.insert(0, str(TOOLS))
from native import fingerprint
from unity_assets import bundle, serialized

REVISION = '9a71210244df6a1db918b9637a43418c4727a5fd'
CAB = 'CAB-7983df61b3ae63c96fb4e076fc3d80af'
PATH_ID = 6070581171229484677
HOLDER = 'buff_template_holder.53b453.ab'
KEYS = tuple('ep_break_' + k + suffix for k in ('fire', 'dark', 'anger') for suffix in ('', '_char', '_enemy')) + ('ep_break_dark[ratio_atk]', 'periodic_magic_damage', 'periodic_element_damage')


def mirror(path, expected):
    raw = subprocess.check_output(
        ['git', '-C', str(ROOT / 'assets/arknights-game-data'), 'show', f'{REVISION}:{path}']
    )
    sha256 = hashlib.sha256(raw).hexdigest()
    assert sha256 == expected, (path, sha256)
    return json.loads(raw), dict(revision=REVISION, path=path, bytes=len(raw), sha256=sha256)


def selected_fields(value, keys):
    return {k: value[k] for k in keys if k in value}


def project(value):
    if isinstance(value, list):
        return [project(x) for x in value]
    if not isinstance(value, dict):
        return value
    result = selected_fields(value, (
        '$type', '_targetType', '_sourceType', '_targetSide', '_side', '_sideMask', '_isUnset',
        '_damageType', '_damageKey', '_modifierKey', '_isDerivedBuff',
        '_finishDerivedBuffIfParentFinish', '_buffKey', '_loadFromBlackboard',
    ))
    if '_buff' in value:
        result['_buff'] = selected_fields(value['_buff'], (
            'buffKey', 'loadFromDB', 'templateKey', 'lifeTimeType', 'durationKey',
            'lifeTime', 'triggerInterval', 'overrideType', 'blackboard', 'triggerCnt', 'firstTriggerInterval',
        ))
    for key in ('_conditionNode', '_conditionsNode', '_succeedNodes', '_failNodes'):
        if key in value:
            result[key] = project(value[key])
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    source = args.game / 'Arknights_Data/StreamingAssets/AB/Windows/config' / HOLDER
    provenance = fingerprint(source)
    assert provenance['sha256'] == '68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d'
    spec = importlib.util.spec_from_file_location('tree_reader', TREE_READER)
    reader = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(reader)
    data = dict(bundle(source)[0])[CAB]
    obj = next(item for item in serialized(data)['objects'] if item['id'] == PATH_ID)
    raw = data[obj['start']:obj['start'] + obj['size']]
    decoded = reader.decode(raw, reader.trees(data)[obj['typeid']])
    templates = []
    for i, t in enumerate(decoded['_templates']['Array']):
        if t['templateKey'] not in KEYS:
            continue
        events = [
            dict(event=e['key'], actions=project(json.loads(e['value']['SerializedState'])))
            for e in t['eventToActions']['_items']['Array']
            if e['key'] in (0, 2)
        ]
        templates.append(dict(index=i, key=t['templateKey'], events=events))
    assert {x['key'] for x in templates} == set(KEYS)
    breaks, break_src = mirror(
        'zh_CN/gamedata/battle/ep_breakbuff_table.json',
        '5d2df31b72546fe0b320173311b44231473080a788a0ac9575eeec58f1c7e8a4',
    )
    buffs, buff_src = mirror(
        'zh_CN/gamedata/buff_table.json',
        '2a37e275c319d72f005f72a1ecf08cade852a3f3223db9d4030416bc53fbcb54',
    )
    output = dict(
        provenance=dict(collectedOn='2026-12-05', holder=provenance,
                        treeReader=fingerprint(TREE_READER), mirrorSources=[break_src, buff_src],
                        scope='Installed Holder action structure; separate fixed mirror rows, not a live runtime observation.'),
        result=dict(file=CAB, pathId=str(PATH_ID), objectSha256=hashlib.sha256(raw).hexdigest(),
                    templates=templates,
                    breakData={k: breaks[k] for k in ('SANITY', 'WATER', 'FIRE', 'DARK', 'ANGER')},
                    buffData={k: selected_fields(buffs[k], (
                        'templateKey', 'lifeTimeType', 'durationKey', 'lifeTime',
                        'triggerInterval', 'triggerCnt', 'firstTriggerInterval', 'waitFirstTriggerInterval', 'overrideType', 'disableOverride', 'attributes', 'blackboard',
                    )) for k in KEYS if k in buffs}),
    )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
