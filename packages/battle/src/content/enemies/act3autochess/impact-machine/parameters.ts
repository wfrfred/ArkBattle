import { assertPositiveNumber, assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { perSecondToPerTick } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readNamedSkill,
    readSkillBlackboard,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_9027_acfnca";

function positive(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveNumber(amount, key);

    return amount;
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const { groundBoundImmune, ...attributes } = data.attributes;
    if (groundBoundImmune !== true) {
        throw new TypeError("expected ground-bound immunity for impact machine");
    }

    const launch = readNamedSkill(data, "Launch");
    const fall = readNamedSkill(data, "FalldownImpl");
    if (
        launch.spCost !== 45 ||
        fall.spCost !== 0 ||
        [launch, fall].some(
            (skill) => skill.priority !== 0 || skill.cooldown !== 0 || skill.initCooldown !== 0,
        )
    ) {
        throw new TypeError("unsupported impact machine skills");
    }

    const talent = readTalentBlackboard(data);
    const limit = value(talent, "Falldown.max_valid_stack_cnt");
    assertPositiveSafeInteger(limit, "Falldown pass count");

    return {
        id,
        ...readBaseParameters({ ...data, attributes }),
        ...readActionAttributes(attributes),
        massLevel: readMassLevel(attributes),
        moveSpeedPerSecond: readFlyingSpeed(data),
        speedScale: positive(talent, "MoveSpeed.move_speed"),
        limit,
        attackScale: positive(readSkillBlackboard(fall), "atk_scale"),
        recoil: {
            threshold: positive(talent, "Init.damage_threshold"),
            step: positive(talent, "Init.move_step"),
            maxPerTick: perSecondToPerTick(positive(talent, "Init.max_offset_per_second")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
