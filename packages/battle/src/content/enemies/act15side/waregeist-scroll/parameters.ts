import type { EnemyData } from "../../../../data/enemy-database.js";
import { hitCount } from "../../../common/effects/hit-count.js";
import { readEnemyId } from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readWaregeist } from "../../mechanics/waregeist/body.js";

export const enemyId = "enemy_1197_sfshu";

export const advancedId = "enemy_1197_sfshu_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);

    return readWaregeist(
        data,
        lookup,
        id === enemyId ? "enemy_1198_msfshu" : "enemy_1198_msfshu_2",
        hitCount,
    );
}

export type Parameters = ReturnType<typeof resolve>;
