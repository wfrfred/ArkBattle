import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readSingleSkill,
    readSpData,
    readSkillBlackboard,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10087_hlchgr";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const talent = readTalentBlackboard(data);
    const entry = readSingleSkill(data, "ForeverEnhance");
    const skill = readSkillBlackboard(entry);

    const sp = readSpData(data);
    if (sp.spType !== "INCREASE_WITH_TIME") {
        throw new TypeError("expected time recovery");
    }

    const intervalTicks = secondsToTicks(value(talent, "SkillTrigger.interval"));
    const maxStacks = value(talent, "SkillTrigger.max_stack_cnt");
    const cost = numeric(entry, "spCost");
    assertPositiveSafeInteger(intervalTicks, "intervalTicks");
    assertPositiveSafeInteger(maxStacks, "maxStacks");
    assertPositiveSafeInteger(cost, "cost");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        intervalTicks,
        maxStacks,
        cost,
        initial: numeric(sp, "initSp"),
        capacity: numeric(sp, "maxSp"),
        increment: numeric(sp, "increment"),
        attackBase: value(talent, "AttributeStorage.atk"),
        speedBase: value(talent, "AttributeStorage.move_speed"),
        attackBonus: value(skill, "atk_add"),
        speedBonus: value(skill, "move_speed_add"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
