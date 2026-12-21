import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readNamedSkill,
    readSkillBlackboard,
} from "../../common/parameters.js";

export const enemyIds = ["enemy_9014_acstma", "enemy_9015_acstmb"] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const launch = readNamedSkill(data, "1");
    const entry = readNamedSkill(data, "2");
    if (
        launch.spCost !== 0 ||
        launch.priority !== 0 ||
        entry.spCost !== 0 ||
        entry.priority !== 0 ||
        entry.initCooldown !== 0
    ) {
        throw new TypeError("unsupported armor hand skill configuration");
    }

    const board = readSkillBlackboard(launch);
    const hits = value(board, "max_hit_cnt");
    assertPositiveSafeInteger(hits, "max_hit_cnt");

    function amount(key: string) {
        const result = value(board, key);
        assertNonnegativeNumber(result, key);

        return result;
    }

    const sword = id === enemyIds[0];

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        attackScale: sword ? 1 : 1.5,
        releaseTicks: sword ? 24 : 26,
        maxScale: sword ? null : 1,
        blink: sword ? "left_hand_blink" : "right_hand_blink",
        origin: sword ? "left_hand_origin" : "right_hand_origin",
        entryCooldownTicks: secondsToTicks(numeric(entry, "cooldown")),
        initialTicks: secondsToTicks(numeric(launch, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(launch, "cooldown")),
        hits,
        damageScale: amount("damage_scale"),
        downTicks: secondsToTicks(amount("special_stun_duration")),
        stunTicks: secondsToTicks(amount("stun")),
        dotTicks: secondsToTicks(amount("dot_duration")),
        dotDamage: amount("dot_damage"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
