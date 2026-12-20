import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readSpData,
    readSingleSkill,
    readSkillBlackboard,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readWalkingSpeed,
    readTalentBlackboard,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_1320_wdrrl_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "AOEAttack");
    if (skill.spCost !== 1 || skill.priority !== 0) {
        throw new TypeError("unsupported AOEAttack configuration");
    }

    const skillBoard = readSkillBlackboard(skill);
    if (skill.initCooldown !== 0 || skill.cooldown !== 0) {
        throw new TypeError("expected a one-shot skill without cooldown");
    }

    const sp = readSpData(data);
    if (
        sp.spType !== "INCREASE_WITH_TIME" ||
        sp.increment !== 0 ||
        sp.maxSp !== 1 ||
        sp.initSp !== 1
    ) {
        throw new TypeError("expected one initial SP without recovery");
    }

    const scale = value(skillBoard, "atk_scale");
    assertPositiveNumber(scale, "splash multiplier");

    if (value(board, "AOEAttack.atk_scale") !== scale) {
        throw new TypeError("inconsistent AOEAttack multipliers");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        scale,
        initial: numeric(sp, "initSp"),
        capacity: numeric(sp, "maxSp"),
        cost: numeric(skill, "spCost"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
