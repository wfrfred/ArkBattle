import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSkillBlackboard,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1509_mousek";

function spell(skill: JsonObject) {
    return {
        priority: numeric(skill, "priority"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        damage: value(readSkillBlackboard(skill), "damage"),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talents = readTalentBlackboard(data);
    const layer = [...data.layers].reverse().find((entry) => entry.skills != null);
    const skills = denseArray(layer?.skills, "enemy skills").map((entry) =>
        record(entry, "enemy skill"),
    );
    const drift = skills.find((skill) => skill.prefabKey === "DriftSand");
    const storm = skills.find((skill) => skill.prefabKey === "SandStorm");
    if (
        !drift ||
        !storm ||
        skills.length !== 3 ||
        !skills.some((skill) => skill.prefabKey === "Mark")
    ) {
        throw new TypeError("expected DriftSand, SandStorm and Mark");
    }

    const board = readSkillBlackboard(storm);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        capacity: value(talents, "shield.dynamic"),
        defenseBonus: value(talents, "defup.def"),
        threshold: value(talents, "enrage.hp_ratio"),
        damageScale: value(talents, "enrage.damage_scale"),
        driftSand: spell(drift),
        sandStorm: {
            ...spell(storm),
            attackScale: 1 + value(board, "atk"),
            durationTicks: secondsToTicks(value(board, "duration")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
