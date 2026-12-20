import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { hitCount } from "../../../common/effects/hit-count.js";
import { readEnemyId, readTalentBlackboard } from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readWaregeist } from "../../mechanics/waregeist/body.js";

export const enemyId = "enemy_1207_sfji";

export const advancedId = "enemy_1207_sfji_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    const parameters = readWaregeist(
        data,
        lookup,
        id === enemyId ? "enemy_1208_msfji" : "enemy_1208_msfji_2",
        hitCount,
    );
    const board = readTalentBlackboard(data);
    if (value(board, "DeadSpawn.cnt_add") !== -1) {
        throw new TypeError("expected to spend one spearhead per output");
    }

    return {
        ...parameters,
        attackBonus: value(board, id === enemyId ? "Atkup.atk" : "AtkUp.atk"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
