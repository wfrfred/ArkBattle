import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    numeric,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10003_trwlpl_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skills = denseArray(
        [...data.layers].reverse().find((layer) => layer.skills != null)?.skills,
        "enemy skills",
    );
    const eat = record(skills[1], "Eat");
    if (
        skills.length !== 3 ||
        record(skills[0], "Devour").prefabKey !== "Devour" ||
        eat.prefabKey !== "Eat" ||
        eat.spCost !== 0 ||
        eat.cooldown !== 0 ||
        eat.initCooldown !== 0 ||
        record(skills[2], "InitEat").prefabKey !== "InitEat"
    ) {
        throw new TypeError("unsupported rampaging maneater skills");
    }

    const duration = value(readSkillBlackboard(eat), "duration");
    assertPositiveNumber(duration, "Eat duration");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        attackSpeed: numeric(data.attributes, "attackSpeed", 100),
        digestionTicks: secondsToTicks(duration),
    };
}

export type Parameters = ReturnType<typeof resolve>;
