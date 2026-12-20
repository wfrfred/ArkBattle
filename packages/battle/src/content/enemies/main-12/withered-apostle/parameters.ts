import { secondsToTicks } from "../../../../core/tick.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readSingleSkill,
} from "../../common/parameters.js";
import { summon, type Lookup } from "../../common/summon.js";
import * as seed from "./summons/parameters.js";
import { create as createSeed } from "./summons/unit.js";

export const enemyId = "enemy_1321_wdarft";

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "BornBugs");
    if (skill.spCost !== 0) {
        throw new TypeError("expected BornBugs without SP cost");
    }

    const seedData = lookup(seed.enemyId);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        seed: summon(seedData, createSeed(seed.resolve(seedData)), "WAVE"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
