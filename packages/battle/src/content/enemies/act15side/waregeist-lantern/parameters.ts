import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { hitCount } from "../../../common/effects/hit-count.js";
import {
    readEnemyId,
    numeric,
    readTalentBlackboard,
    readSingleSkill,
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readWaregeist } from "../../mechanics/waregeist/body.js";
import { enemyId as ironLampstandId } from "../iron-lampstand/parameters.js";

export const enemyId = "enemy_1209_sfden";

export const advancedId = "enemy_1209_sfden_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    const parameters = readWaregeist(
        data,
        lookup,
        id === enemyId ? "enemy_1210_msfden" : ironLampstandId,
        hitCount,
    );
    const skill = readSingleSkill(data, "InvisibleShield");
    const duration = value(readTalentBlackboard(data), "InvisibleShield.duration");
    assertPositiveNumber(duration, "InvisibleShield duration");

    return {
        ...parameters,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        durationTicks: secondsToTicks(duration),
    };
}

export type Parameters = ReturnType<typeof resolve>;
