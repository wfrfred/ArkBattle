import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { ChargedSpDefinition } from "../../../../core/unit/capability/skill/index.js";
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
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1516_jakill";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const storm = readNamedSkill(data, "ironsandstorm");
    const piercing = readNamedSkill(data, "armorpiercing");
    const raw = readSpData(data);
    const cost = numeric(storm, "spCost");
    assertPositiveSafeInteger(cost, "ironsandstorm cost");

    if (
        raw.spType !== "INCREASE_WHEN_ATTACK" ||
        piercing.spCost !== cost ||
        [storm, piercing].some((skill) => skill.initCooldown !== 0 || skill.cooldown !== 0)
    ) {
        throw new TypeError("unsupported Jesselton skill cycle");
    }

    const sp: ChargedSpDefinition = {
        initial: numeric(raw, "initSp"),
        cost: { default: cost, min: 1, max: null },
        maxCharges: numeric(raw, "maxSp") / cost,
        recovery: { type: "ACTION", amount: numeric(raw, "increment") },
        recoverySpeed: { default: 0, min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
    const talent = readTalentBlackboard(data);
    const sand = readSkillBlackboard(storm);
    const blade = readSkillBlackboard(piercing);
    const maxTargets = value(sand, "max_target");
    const stunTicks = secondsToTicks(value(sand, "stun"));
    const penetration = value(blade, "def_penetrate");
    const rebirthTicks = secondsToTicks(value(talent, "reborn.duration"));
    assertPositiveSafeInteger(maxTargets, "max_target");
    assertPositiveSafeInteger(stunTicks, "stun");
    assertPositiveSafeInteger(rebirthTicks, "reborn.duration");
    assertNonnegativeNumber(penetration, "def_penetrate");

    if (value(blade, "times") !== 2 || value(talent, "reborn.sp") !== -1) {
        throw new TypeError("unsupported Jesselton rebirth or strike count");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        sp,
        maxTargets,
        stunTicks,
        penetration,
        rebirthTicks,
        resistanceBonus: value(talent, "enhance.magic_resistance"),
        attackBonus: value(talent, "enhance.atk"),
        defenseBonus: value(talent, "enhance.def"),
        intervalDelta: secondsToTicks(value(talent, "enhance.base_attack_time")),
        speedBonus: value(talent, "enhance.move_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
