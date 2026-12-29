import json
from pathlib import Path
from collections import Counter

root = Path('assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess')
total = 0
matches = Counter()
for file in sorted(root.rglob('*.json')):
    level = json.loads(file.read_text())
    if not isinstance(level, dict) or not level.get('mapData'):
        continue
    total += 1
    data = level['mapData']
    grid = data['map']
    tiles = data['tiles']
    found = Counter()
    for row in grid:
        for index in row:
            tile = tiles[index]
            if tile['tileKey'] in {'tile_infection','tile_mire'}:
                found[(tile['tileKey'],tile['buildableType'])] += 1
    for p in (level.get('predefines') or {}).get('tokenInsts',[]):
        if p['inst']['characterKey'] != 'trap_1106_achplat':
            continue
        pos = p['position']
        tile = tiles[grid[-1-pos['row']][pos['col']]]
        found[('trap_1106_achplat','hidden' if p['hidden'] else 'visible',tile['tileKey'],tile['buildableType'])] += 1
    matches.update(sorted({k[0] for k in found}))
    if found:
        print(file.relative_to(root),dict(found))
print('Maps',total,dict(matches))
