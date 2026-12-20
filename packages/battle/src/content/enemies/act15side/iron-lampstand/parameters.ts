import type { EnemyData } from "../../../../data/enemy-database.js";
import { readCompanion } from "../../mechanics/waregeist/companion.js";

export const enemyId = "enemy_1210_msfden_2";

export function resolve(data: EnemyData) {
    return readCompanion(data, enemyId);
}

export type Parameters = ReturnType<typeof resolve>;
