"""Resolve registered units and their native prefab keys from Content and game data."""

import json
import subprocess
from pathlib import Path

EXCEL = Path("assets/arknights-game-data/zh_CN/gamedata/excel")


def prefab_key(slot, skill_table):
    if slot["overridePrefabKey"]:
        return slot["overridePrefabKey"]
    skill = slot["skillId"]
    key, = {level["prefabId"] or skill for level in skill_table[skill]["levels"]}
    return key


def operators(skill_table):
    ids = subprocess.check_output([
        "node", "--input-type=module", "-e",
        'import {operatorFactories} from "arkbattle/content/operators/catalog.js";'
        'console.log(JSON.stringify([...operatorFactories.keys()]));',
    ])
    characters = json.loads((EXCEL / "character_table.json").read_bytes())
    characters.update(json.loads((EXCEL / "char_patch_table.json").read_bytes())["patchChars"])
    return {
        key: {s["skillId"]: prefab_key(s, skill_table)
              for s in characters[key]["skills"]}
        for key in sorted(json.loads(ids))
    }


def enemies():
    return json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
        import { createEnemyResolver, enemyFactories } from "arkbattle/content/enemies/catalog.js";
        import { selectEnemyData } from "arkbattle/data/enemy-database.js";
        import { loadEnemyDatabase } from "arkbattle/data/load.js";
        const database = await loadEnemyDatabase();
        const resolve = createEnemyResolver(database);
        const entries = {};
        for (const id of [...enemyFactories.keys()].sort()) {
            const { definition } = resolve({ id, level: 0, overwrittenData: null });
            const { fields } = selectEnemyData(database.get(id), 0);
            entries[id] = {
                prefab: fields.prefabKey,
                actions: (definition.action?.definitions ?? []).map(a => ({
                    id: a.id, normal: a.normalAttack,
                    combat: definition.action.engagementAttack === a.id,
                })),
                skill: definition.skill?.definition.id,
            };
        }
        console.log(JSON.stringify(entries));
    """]))
