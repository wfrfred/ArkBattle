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

export const enemyId = "enemy_10001_trslim";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skill = data.layers
        .flatMap((layer) => denseArray(layer.skills ?? [], "enemy skills"))
        .map((item) => record(item, "enemy skill"))
        .reverse()
        .find((item) => item.prefabKey === "StartRun");
    if (skill === undefined) {
        throw new TypeError("missing StartRun");
    }

    const skillBoard = readSkillBlackboard(skill);

    return {
        id,
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        speedScale: value(skillBoard, "move_speed"),
        freeTicks: secondsToTicks(value(skillBoard, "block_free_time")),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;
