import { secondsToTicks } from "../../../../core/tick.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readBrood, readDeathrattle } from "../../mechanics/infestation/split.js";

export const enemyId = "enemy_1133_harchn";

export const alphaId = "enemy_1133_harchn_2";

export const enemyIds = [enemyId, alphaId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "SummonToken");
    if (skill.spCost !== 0) {
        throw new TypeError("expected SummonToken without SP cost");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        token: readBrood(readSkillBlackboard(skill), "", lookup),
        deathrattle: readDeathrattle(data, lookup),
    };
}

export type Parameters = ReturnType<typeof resolve>;
