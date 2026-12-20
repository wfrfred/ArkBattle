import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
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
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const corruptedId = "enemy_1513_dekght";

export const witheredId = "enemy_1513_dekght_2";

export const enemyIds = [corruptedId, witheredId] as const;

function crossScale(board: Blackboard, prefix: string) {
    if (board.find((entry) => entry.key === prefix + ".range_id")?.valueStr !== "x-5") {
        throw new TypeError("expected knight cross range");
    }

    return value(board, prefix + ".atk_scale");
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const skill = readSingleSkill(data, id === corruptedId ? "ChargeAttack" : "TripleAttack");
    const board = readSkillBlackboard(skill);
    const base = {
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        rage: {
            attack: value(talent, "triggerrage.atk"),
            speed: value(talent, "triggerrage.attack_speed"),
            movement: value(talent, "triggerrage.move_speed"),
        },
    };

    return id === corruptedId
        ? ({
              ...base,
              id,
              normalSplash: crossScale(talent, "aoe.attack@dekght[aoe]"),
              chargeSplash: crossScale(board, "dekght[aoe]"),
              chargeScale: value(board, "atk_scale"),
              chargeTicks: secondsToTicks(value(board, "duration")),
          } as const)
        : ({
              ...base,
              id,
              rangeRadius: numeric(data.fields, "rangeRadius"),
              bombScale: crossScale(board, "dekght_2[aoe]"),
              delayTicks: secondsToTicks(value(board, "dekght_2[aoe].interval")),
          } as const);
}

export type Parameters = ReturnType<typeof resolve>;
