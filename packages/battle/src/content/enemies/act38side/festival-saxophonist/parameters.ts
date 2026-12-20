import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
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

export const enemyId = "enemy_10034_cnvsax";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        fire: readFire(data),
    };
}

export type Parameters = ReturnType<typeof resolve>;

function readFire(data: EnemyData) {
    const skill = readSingleSkill(data, "fire");
    if (skill.spCost !== 0) {
        throw new TypeError("expected a single fire skill without SP cost");
    }

    const board = readSkillBlackboard(skill);

    function ticks(key: string) {
        const time = value(board, key);
        assertPositiveNumber(time, key);

        return secondsToTicks(time);
    }

    const scale = value(board, "atk_scale");
    const burn = value(board, "ep_damage_ratio");
    assertNonnegativeNumber(scale, "atk_scale");
    assertNonnegativeNumber(burn, "ep_damage_ratio");

    return {
        scale,
        burn,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        hitTicks: ticks("hit_interval"),
        durationTicks: ticks("enemy_cnvsax[cd].duration"),
        intervalTicks: ticks("enemy_cnvsax[cd].interval"),
        resetTicks: ticks("enemy_cnvsax[cd].cooldown"),
    };
}
