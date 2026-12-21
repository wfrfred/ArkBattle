import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readNamedSkill,
    readSkillBlackboard,
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9024_acsgnt";

function positive(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveNumber(amount, key);

    return amount;
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const snowy = readNamedSkill(data, "Switch2Snowy");
    const giant = readNamedSkill(data, "Switch2Giant");
    const attract = readNamedSkill(data, "Attract");
    const power = readNamedSkill(data, "PowerAttack");
    const sp = readSpData(data);
    const initial = numeric(sp, "initSp");
    const capacity = numeric(sp, "maxSp");
    const cost = numeric(attract, "spCost");
    const blocks = value(talent, "BlockEnemy.block_cnt");
    const range = numeric(data.fields, "rangeRadius");
    const baseHp = value(talent, "BondBuff.base_max_hp");
    assertNonnegativeNumber(baseHp, "BondBuff.base_max_hp");
    assertPositiveNumber(range, "rangeRadius");
    assertPositiveSafeInteger(cost, "Attract spCost");
    assertNonnegativeSafeInteger(initial, "initSp");
    assertPositiveSafeInteger(capacity, "maxSp");
    assertPositiveSafeInteger(blocks, "BlockEnemy.block_cnt");

    if (
        numeric(data.attributes, "blockCnt") !== 0 ||
        sp.spType !== "INCREASE_WITH_TIME" ||
        initial > capacity ||
        cost > capacity ||
        attract.priority !== 1 ||
        [snowy, giant, power].some((skill) => skill.priority !== 0 || skill.spCost !== 0) ||
        [snowy, attract, power].some((skill) => skill.cooldown !== 0 || skill.initCooldown !== 0) ||
        giant.cooldown !== 9999999 ||
        giant.initCooldown !== 9999999
    ) {
        throw new TypeError("unsupported sleepless mountain configuration");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        range,
        blocks,
        meleeRange: positive(talent, "BlockEnemy.attack@ability_range_radius"),
        idleTicks: secondsToTicks(positive(talent, "SwitchMode.interval")),
        frozenScale: positive(talent, "FrozenBreak.atk_scale"),
        switchRange: positive(readSkillBlackboard(snowy), "range_radius"),
        attractRange: positive(readSkillBlackboard(attract), "range_radius"),
        powerRange: positive(readSkillBlackboard(power), "range_radius"),
        bond: {
            step: positive(talent, "BondBuff.stackStep"),
            baseHp,
            hpPerStack: positive(talent, "BondBuff.max_hp_per_stack"),
            baseAttack: positive(talent, "BondBuff.base_atk"),
            attackPerStack: positive(talent, "BondBuff.attack_per_stack"),
        },
        cost,
        sp: {
            initial,
            capacity,
            recovery: { type: "TIME" as const },
            recoverySpeed: { default: numeric(sp, "increment"), min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
