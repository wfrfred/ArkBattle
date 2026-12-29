"""Recount the archived season in a local ArknightsGameData checkout."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

root = Path("assets/arknights-game-data/zh_CN/gamedata")
files = [
    "excel/activity_table.json",
    "excel/range_table.json",
    "excel/uniequip_table.json",
    "battle/buff_template_data.json",
    "buff_table.json",
    "levels/enemydata/enemy_database.json",
]
version = "V3_1_1"
mode = "mode_multi_abyss"
with (root / files[0]).open() as table:
    season = json.load(table)["activity"]["AUTOCHESS"]["act3autochess"][version]
rounds = season["battleDataDict"][mode]
bonds = season["modeDataDict"][mode]["activeBondIdList"]
skills = season["skillInfoDataDict"]
stages = set()
for band in season["bandDataListDict"].values():
    stage = band["effectId"]
    while stage and stage not in stages:
        stages.add(stage)
        stage = skills[stage]["unlockEffectId"]

forms = [entry["garrisonIds"] or [] for entry in season["charChessDataDict"].values()]
bound = {key for form in forms for key in form}
garrisons = season["garrisonDataDict"]
effects = season["effectInfoDataDict"]
traps = season["trapChessDataDict"]
equipment = {key for key, row in effects.items() if row["effectType"] == "EQUIP"}
linked = {entry["effectId"] for entry in traps.values()}
indirect = {
    key: sorted(
        owner for owner, entry in garrisons.items()
        if owner != key and any(b.get("valueStr") == key for b in entry["blackboard"] or [])
    )
    for key in sorted(garrisons.keys() - bound)
}
result = {
    "sha256": {name: sha256((root / name).read_bytes()).hexdigest() for name in files},
    "act3autochess": version,
    "tables": {
        name: len(season[name]) for name in (
            "bandDataListDict", "skillInfoDataDict", "bondInfoDict", "charShopChessDatas",
            "charChessDataDict", "diyChessDict", "garrisonDataDict", "trapShopChessDatas",
            "trapChessDataDict", "effectInfoDataDict", "effectBuffInfoDataDict", "effectChoiceInfoDict",
        )
    },
    "linkedSkillCount": len(stages),
    "formsByGarrisonCount": dict(sorted(Counter(map(len, forms)).items())),
    "directGarrisonsByEvent": Counter(garrisons[k]["eventType"] for k in sorted(bound)),
    "unboundGarrisonReferences": indirect,
    "effectsByType": Counter(entry["effectType"] for entry in effects.values()),
    "unlinkedEquipmentEffects": sorted(equipment - linked),
    "choicesByType": Counter(entry["choiceType"] for entry in season["effectChoiceInfoDict"].values()),
    mode: {
        "bonds": {b: season["bondInfoDict"][b]["effectId"] for b in bonds},
        "specialPreparation": [r for r, rows in rounds.items() if any(x["isSpPrepare"] for x in rows)],
        "bosses": {r: [x["bossId"] for x in rows] for r, rows in rounds.items() if any(x["bossId"] for x in rows)},
    },
}
print(json.dumps(result, ensure_ascii=False, indent=2))
