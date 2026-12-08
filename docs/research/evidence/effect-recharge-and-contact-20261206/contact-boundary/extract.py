#!/usr/bin/env python3
"""Select the contact-aura configuration fields needed for Case 01."""
import argparse
import json
import runpy
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import bundle, serialized, script

SELECTIONS = {
    'charpack/char_492_quercu.4f0fc9.ab': [-9041218161622603165, 5336823441623919203, 6925130462380730979],
    'charpack/char_4114_harold.3a02b1.ab': [-2736041084818351890],
    'charpack/char_4163_rosesa.a1d296.ab': [3942711374297053818, 5055836479690324602],
    'battle/prefabs/[uc]skills.9ad938.ab': [-5653823425127780868],
    'battle/prefabs/[uc]equips.77da25.ab': [6379002364362395928],
}
AURA_FIELDS = (
    '_selfOption', '_removeBuffWhenTargetLeave', '_removeBuffWhenAbilityDetached',
    '_onlyAddBuffOnceForEachTarget', '_ignoreOwnerFakeDeath',
)
BUFF_FIELDS = (
    'buffKey', 'templateKey', 'disableOverride', 'overrideKey', 'overrideType',
    'independentCharacterSource', 'priority', 'lifeTimeType', 'lifeTime', 'triggerInterval',
    'waitFirstTriggerInterval', 'isSilenceable',
)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    args = p.parse_args()
    base = args.game / 'Arknights_Data/StreamingAssets/AB/Windows'
    decoder_path = ROOT / 'docs/research/evidence/special-redeploy-failure-20261122/extract_prefab.py'
    decode = runpy.run_path(str(decoder_path))
    script_path = base / 'anon/76d3c22213155a6eeaed6d0e36b96036.bin'
    scripts = {
        row['id']: script(row, data)
        for file, data in bundle(script_path)[0]
        if file == 'CAB-658d74aab777086fc32b93f385be999a'
        for row in serialized(data)['objects'] if row['classid'] == 115
    }
    rows = []
    for relative, ids in SELECTIONS.items():
        path = base / relative
        for file, data in bundle(path)[0]:
            if file.endswith(('.resS', '.resource')):
                continue
            objects = {row['id']: row for row in serialized(data)['objects']}
            selected = set(ids) & objects.keys()
            if not selected:
                continue
            layouts, external = decode['trees'](data)

            def parsed(id):
                row = objects[id]
                return decode['decode'](data[row['start']:row['start']+row['size']], layouts[row['typeid']])

            for id in sorted(selected):
                aura = parsed(id)
                validator_id = aura['_targetValidator']['m_PathID']
                validator = parsed(validator_id)
                assert scripts[aura['common:490']['m_PathID']]['name'] == 'AuraAbility'
                assert scripts[validator['common:490']['m_PathID']]['name'] == 'TargetValidator'
                rows.append({
                    'bundle': relative, 'serializedFile': file, 'auraPathId': str(id),
                    'auraScript': scripts[aura['common:490']['m_PathID']],
                    'auraFields': {k: aura[k] for k in AURA_FIELDS},
                    'buffs': [{k: b[k] for k in BUFF_FIELDS} for b in aura['_buffs']['Array']],
                    'validatorPathId': str(validator_id),
                    'validatorScript': scripts[validator['common:490']['m_PathID']],
                    'targetOptions': validator['_targetOptions'],
                })
    assert len(rows) == sum(map(len, SELECTIONS.values()))
    result = {
        'collectedOn': '2026-12-08',
        'provenance': {
            'scope': 'Selected serialized fields; not runtime XLua or callback replay.',
            'client': {
                'dll': fingerprint(args.game / 'GameAssembly.dll'),
                'metadata': fingerprint(args.game / 'Arknights_Data/il2cpp_data/Metadata/global-metadata.dat'),
            },
            'prefabs': [fingerprint(base / relative) for relative in SELECTIONS],
            'scriptBundle': fingerprint(script_path),
            'decoder': fingerprint(decoder_path),
            'tool': fingerprint(Path(__file__)),
        },
        'result': rows,
    }
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
