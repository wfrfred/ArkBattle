import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readSingleSkill,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_9016_acstmr";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const boom = readSingleSkill(data, "Boom");
    if (
        boom.priority !== 0 ||
        boom.spCost !== 0 ||
        boom.cooldown !== 0 ||
        boom.initCooldown !== 0
    ) {
        throw new TypeError("unsupported Boom configuration");
    }

    const board = readTalentBlackboard(data);
    const hit = value(board, "check_block.hit");
    const power = value(board, "killed.value");
    const stun = value(board, "killed.stun");
    const duration = value(board, "killed.duration");
    assertPositiveNumber(hit, "missile hit");
    assertPositiveNumber(power, "blast power");
    assertPositiveNumber(stun, "blast stun");

    if (duration !== 10) {
        throw new TypeError("unsupported killed.duration for projectile_enemy_acstmr_s1");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        hit,
        blast: { power, stunTicks: secondsToTicks(stun) },
    };
}

export type Parameters = ReturnType<typeof resolve>;
