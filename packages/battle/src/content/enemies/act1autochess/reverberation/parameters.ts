import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readWalkingSpeed,
    readMassLevel,
    readActionAttributes,
    readTalentBlackboard,
    readSpData,
    readSingleSkill,
    numeric,
} from "../../common/parameters.js";

export const enemyId = "enemy_9023_acdums";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const sp = readSpData(data);
    const skill = readSingleSkill(data, "Skill");
    assertPositiveSafeInteger(sp.maxSp, "reverberation SP capacity");

    if (sp.spType !== "INCREASE_WHEN_TAKEN_DAMAGE" || skill.spCost !== sp.maxSp) {
        throw new TypeError("unsupported reverberation SP");
    }

    const passionHits = value(board, "1.hit_times_to_switch");
    const depressionHits = value(board, "2.hit_times_to_switch");
    assertPositiveSafeInteger(passionHits, "1.hit_times_to_switch");
    assertPositiveSafeInteger(depressionHits, "2.hit_times_to_switch");

    function ratio(key: string) {
        const result = value(board, key);
        assertNonnegativeNumber(result, key);

        return result;
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        sp: {
            initial: numeric(sp, "initSp"),
            capacity: numeric(sp, "maxSp"),
            recovery: { type: "HIT" as const, amount: numeric(sp, "increment") },
            recoverySpeed: { default: 0, min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
        passionHits,
        depressionHits,
        attackSpeedBonus: value(board, "1.attack_speed"),
        attackBonus: value(board, "2.atk"),
        moveSpeedBonus: value(board, "2.move_speed"),
        retaliationScale: ratio("3.atk_scale"),
        retaliationRatio: ratio("3.ep_damage_ratio"),
        passionRatio: ratio("4.ep_damage_ratio_passion"),
        depressionRatio: ratio("4.ep_damage_ratio_depassion"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
