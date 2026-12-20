import { assert, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { record, denseArray } from "../../../../data/json.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSkillBlackboard,
    numeric,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1438_dspred";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skills = denseArray(
        [...data.layers].reverse().find((layer) => layer.skills != null)?.skills,
        "current envoy skills",
    );
    const search = record(skills[0], "search");
    const execute = record(skills[1], "execute");
    assert(
        skills.length === 2 && search.prefabKey === "0" && execute.prefabKey === "1",
        "unexpected current envoy skills",
        TypeError,
    );
    const bonuses = readSkillBlackboard(execute);
    const radius = value(readSkillBlackboard(search), "range_radius");
    assertPositiveNumber(radius, "range_radius");

    return {
        id,
        radius,
        cooldownTicks: secondsToTicks(numeric(search, "cooldown")),
        maxHpBonus: value(bonuses, "maxhp"),
        attackBonus: value(bonuses, "atk"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;
