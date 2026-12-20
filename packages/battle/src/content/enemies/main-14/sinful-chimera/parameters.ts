import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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
    readSingleSkill,
} from "../../common/parameters.js";

export const enemyId = "enemy_1425_lrcmra";

export const proId = "enemy_1425_lrcmra_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "triggerAnim");
    if (skill.spCost !== 0) {
        throw new TypeError("unsupported triggerAnim cost");
    }

    const damage = value(board, "OrigAura.damage");
    assertNonnegativeNumber(damage, "OrigAura.damage");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        attackBoost: value(board, "AtkBoost.atk"),
        damage,
        recovery: value(board, "OrigAura.sp_recover_ratio"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
