#!/usr/bin/env python3
"""Project the current-input native excerpts used for the admission conclusion."""
import argparse
import json
from pathlib import Path

# Inclusive instruction-start ranges; None retains the bounded whole method.
RANGES = {
    67884: None, 68053: None,
    68202: [
        (0x180733590, 0x1807336bf),  # arguments, alive, cancelled, skip
        (0x180733896, 0x1807338ad),  # target before
        (0x180733a00, 0x180733a36),  # cancellation at stage boundary
        (0x180733acc, 0x180733ae3),  # source output
        (0x180733c9e, 0x180733cd1),  # receiver then cancellation
        (0x180733d5d, 0x180733da8),  # beforeTarget, game mode
        (0x180733de6, 0x180733df7),  # default mode
        (0x180733ec4, 0x180733f5a),  # DoApplyModifier slot124 and after
        (0x180733f7b, 0x180733f7d),  # unsuccessful return
    ],
    68204: [
        (0x1807437f0, 0x1807438b0),  # arguments, generic receiver
        (0x1807439f8, 0x180743a2d),  # HP dispatch, not EP
        (0x180743c0c, 0x180743da0),  # complete inlined EP receiver
    ],
    68220: [
        (0x1807353d0, 0x1807354a6),
        (0x180735866, 0x180735884),
        (0x180735a9c, 0x180735b66),  # EP gate and single-element damage
        (0x180735bc0, 0x180735bc2),  # false
    ],
    68221: None,
    68248: None,
    100496: None,
    66910: [(0x1806ec330, 0x1806ec35d), (0x1806ec471, 0x1806ec487),
            (0x1806ec531, 0x1806ec53f)],
    73005: [(0x1809550f0, 0x1809551be)],
    73007: [(0x180955250, 0x1809552fc)],
    73031: [(0x180951610, 0x180951707)],
    73043: [(0x180951b70, 0x180951bea)],
    73052: [(0x180952500, 0x18095267a)],
    85112: None,
    73048: [(0x180954390, 0x18095458f)],
    73049: [(0x180954200, 0x1809542ba)],
    78073: None,
    80573: None,
}
SIGNATURES = {
    68201, 66425, 98446, 66674,
    # All slot124 overrides in the same-name search; none is Character.
    79539, 79550, 79568, 79631, 79661,
    # Slot40 override on giant boss is not relevant to Caleido.
}
FIELDS = {
    'Torappu.Battle.Modifier': {
        'm_value', 'sharedFlagMask', 'ignoreMissFlag', 'ignoreCancelReasonMask',
        'realDelta', '<targetType>k__BackingField', '<deltaType>k__BackingField',
        '<elementType>k__BackingField'},
    'Torappu.Battle.Action.Nodes/ApplyElementDamageBasedOnDamageValue': {
        '_elementType', '_sourceType', '_targetType', '_filterDamageType', '_damageMask'},
    'Torappu.Battle.Modifier/DeltaType': None,
    'Torappu.Battle.Modifier/TargetType': None,
    'Torappu.Battle.Modifier/CancelReason': None,
    'Torappu.Battle.Modifier/SharedFlagIndex': {'SKIP_MODIFIER_EVENT'},
}

def project(data):
    result = data['result']
    methods = [m for m in result['methods'] if m['index'] in RANGES or m['index'] in SIGNATURES]
    bodies = []
    for body in result['bodies']:
        index = body['methodIndex']
        if index not in RANGES:
            continue
        ranges = RANGES[index]
        selected = []
        for fragment in body['fragments']:
            for row in fragment['instructions']:
                address = int(row['address'], 16)
                if ranges is None or any(lo <= address <= hi for lo, hi in ranges):
                    selected.append(row)
        if not selected:
            raise ValueError(f'empty selected body: {index}')
        bodies.append({
            'methodIndex': index, 'fullname': body['fullname'],
            'address': body['fragments'][0]['address'], 'logicalEnd': body['logicalEnd'],
            'selection': 'whole method range' if ranges is None else [[hex(a), hex(b)] for a, b in ranges],
            'selectedInstructions': selected,
            'sourceFragments': [{k: f[k] for k in ('address','end','decodedEnd','fullyDecoded','bytesSha256')}
                                for f in body['fragments']],
        })
    owners = []
    for owner in result['fieldOwners']:
        name = owner['fullname']
        if name in FIELDS:
            fields = FIELDS[name]
            owners.append(owner | {'fields': [f for f in owner['fields'] if fields is None or f['name'] in fields]})
    provenance = data['provenance']
    return {
        'provenance': provenance,
        'result': {
            'selection': result['selection'],
            'projection': 'Bounded excerpts selected by project.py; discontiguous addresses are intentional; omitted paths are not implied decoded.',
            'methods': methods, 'fieldOwners': owners, 'bodies': bodies,
        },
    }

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    for name in ('gate-native.json','gate-dispatch.json','gate-constructor.json'):
        data = json.loads((a.input / name).read_text())
        projected = project(data)
        (a.out / name).write_text(json.dumps(projected, ensure_ascii=False, indent=2) + '\n')
if __name__ == '__main__':
    main()
