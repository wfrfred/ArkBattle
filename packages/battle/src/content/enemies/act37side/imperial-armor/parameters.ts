import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    readSkillBlackboard,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readWalkingSpeed,
    readTalentBlackboard,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_10027_vtsk";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const layer = [...data.layers].reverse().find((entry) => entry.skills != null);
    const skills = denseArray(layer?.skills, "enemy skills");
    const appear = record(skills[0], "Appear");
    if (
        appear.prefabKey !== "Appear" ||
        appear.spCost !== 0 ||
        appear.priority !== 1 ||
        appear.initCooldown !== 0
    ) {
        throw new TypeError("expected priority Appear on entry");
    }

    const opening = readSkillBlackboard(appear);
    const skill = record(skills[1], "MultiCombat");
    if (
        skills.length !== 2 ||
        skill.prefabKey !== "MultiCombat" ||
        skill.spCost !== 0 ||
        skill.priority !== 0
    ) {
        throw new TypeError("unsupported MultiCombat configuration");
    }

    const skillBoard = readSkillBlackboard(skill);
    const rangedScale = value(board, "range.attack@atk_scale_range");
    assertPositiveNumber(rangedScale, "ranged attack multiplier");
    const hits = value(opening, "times");
    if (hits !== 8 || value(skillBoard, "times") !== 3) {
        throw new TypeError("expected eight salvos and three melee strikes");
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
        hits,
        rangedScale,
    };
}

export type Parameters = ReturnType<typeof resolve>;
