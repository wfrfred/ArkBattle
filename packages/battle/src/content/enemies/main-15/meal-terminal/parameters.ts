import { secondsToTicks } from "../../../../core/tick.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { summon, type Lookup } from "../../common/summon.js";
import * as assistant from "../repair-assistant/parameters.js";
import { create as createAssistant } from "../repair-assistant/unit.js";

export const enemyId = "enemy_10077_mpbarr";

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "Spawn");
    if (skill.spCost !== 0) {
        throw new TypeError("expected Spawn without SP cost");
    }

    const board = readSkillBlackboard(skill);
    if (board.find((entry) => entry.key === "enemy_key")?.valueStr !== assistant.enemyId) {
        throw new TypeError("unsupported meal-terminal summon");
    }

    const assistantData = lookup(assistant.enemyId);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        assistant: summon(assistantData, createAssistant(assistant.resolve(assistantData)), "WAVE"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
