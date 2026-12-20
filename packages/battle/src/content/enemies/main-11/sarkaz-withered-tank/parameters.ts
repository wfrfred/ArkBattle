import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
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
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1272_nhtank";

export const proId = "enemy_1272_nhtank_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const meleeScale = value(board, "Empty.attack@chuang_atk_scale");
    assertNonnegativeNumber(meleeScale, "Empty.attack@chuang_atk_scale");

    return {
        id,
        meleeScale,
        ...readSkill(data),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

function readSkill(data: EnemyData) {
    const skill = readSingleSkill(data, "PollutedRangedAtk");
    const sp = readSpData(data);
    if (
        skill.cooldown !== -1 ||
        skill.initCooldown !== -1 ||
        sp.spType !== "INCREASE_WHEN_ATTACK"
    ) {
        throw new TypeError("unsupported tank skill");
    }

    const board = readSkillBlackboard(skill);
    const cost = numeric(skill, "spCost");
    assertPositiveSafeInteger(cost, "tank skill cost");

    const skillRadius = value(board, "range_radius");
    assertPositiveNumber(skillRadius, "range_radius");
    const lowland = value(board, "polluted_damage_low");
    assertNonnegativeNumber(lowland, "polluted_damage_low");
    const highland = value(board, "polluted_damage_high");
    assertNonnegativeNumber(highland, "polluted_damage_high");
    const delayTicks = secondsToTicks(value(board, "projectile_delay_time"));
    assertPositiveSafeInteger(delayTicks, "projectile_delay_time");
    const lifetimeTicks = secondsToTicks(value(board, "projectile_life_time"));
    assertPositiveSafeInteger(lifetimeTicks, "projectile_life_time");

    return {
        cost,
        capacity: numeric(sp, "maxSp"),
        initial: numeric(sp, "initSp"),
        increment: numeric(sp, "increment"),
        skillRadius,
        lowland,
        highland,
        delayTicks,
        lifetimeTicks,
    };
}
