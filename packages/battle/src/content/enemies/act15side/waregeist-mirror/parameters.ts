import type { EnemyData } from "../../../../data/enemy-database.js";
import { hitCount } from "../../../common/effects/hit-count.js";
import { readEnemyId } from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readWaregeist } from "../../mechanics/waregeist/body.js";

export const enemyId = "enemy_1199_sfjin";

export function resolve(data: EnemyData, lookup: Lookup) {
    readEnemyId(data.id, [enemyId]);

    return readWaregeist(data, lookup, "enemy_1200_msfjin", hitCount);
}

export type Parameters = ReturnType<typeof resolve>;
