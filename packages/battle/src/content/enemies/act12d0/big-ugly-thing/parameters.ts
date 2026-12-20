import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readNamedSkill,
    readSkillBlackboard,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1512_mcmstr";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const cut = readNamedSkill(data, "cuttree");
    if (value(readSkillBlackboard(cut), "max_cnt") !== 1) {
        throw new TypeError("expected a single tree");
    }

    const bomb = readSkillBlackboard(readNamedSkill(data, "bomb[reborning]"));
    const talent = readTalentBlackboard(data);
    const meleeScale = value(talent, "combat.attack@mcmstr_rage_attack.atk_scale");
    const bombScale = value(bomb, "atk_scale");
    const duration = value(talent, "reborn.duration");
    const stun = value(bomb, "stun");
    const loss = value(talent, "bird_run.damage");
    assertNonnegativeNumber(meleeScale, "melee scale");
    assertNonnegativeNumber(bombScale, "bomb scale");
    assertPositiveNumber(duration, "reborn.duration");
    assertPositiveNumber(stun, "bomb stun");
    assertPositiveNumber(loss, "bird_run.damage");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        meleeScale,
        cut: {
            initialTicks: secondsToTicks(numeric(cut, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(cut, "cooldown")),
        },
        rebirthTicks: secondsToTicks(duration),
        bomb: { scale: bombScale, stunTicks: secondsToTicks(stun) },
        bird: {
            speed: value(talent, "bird_run.move_speed"),
            defense: value(talent, "bird_run.def"),
            resistance: value(talent, "bird_run.magic_resistance"),
            loss,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
