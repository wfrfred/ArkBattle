import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    numeric,
    readTalentBlackboard,
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10116_ymgtop";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const skill = data.layers
        .flatMap((layer) => denseArray(layer.skills ?? [], "enemy skills"))
        .map((item) => record(item, "enemy skill"))
        .reverse()
        .find((item) => item.prefabKey === "SwitchModeTrigger");
    if (skill === undefined) {
        throw new TypeError("missing SwitchModeTrigger");
    }

    return {
        id,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        protectTicks: secondsToTicks(value(board, "ProtectionTime.protection_duration")),
        rotateTicks: secondsToTicks(value(board, "EndRotate.rotate_duration")),
        intervalTicks: secondsToTicks(value(board, "RotateDamage.interval")),
        radius: value(board, "RotateDamage.attack@range_radius"),
        scale: value(board, "RotateDamage.attack@atk_scale"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;
