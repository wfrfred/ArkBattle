import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2135_shkrbt";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skill = data.layers
        .flatMap((layer) => denseArray(layer.skills ?? [], "enemy skills"))
        .map((item) => record(item, "enemy skill"))
        .reverse()
        .find((item) => item.prefabKey === "Blink");
    if (skill === undefined) {
        throw new TypeError("missing Blink");
    }

    const skillBoard = readSkillBlackboard(skill);

    return {
        id,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        blinkTicks: secondsToTicks(value(skillBoard, "cooldown")),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;
