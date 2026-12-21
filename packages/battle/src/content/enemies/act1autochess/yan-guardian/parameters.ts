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
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_9012_acloon";

function flame(data: EnemyData, id: "Skill" | "Skill_2") {
    const skill = readNamedSkill(data, id);
    if (skill.spCost !== 0 || skill.priority !== 0) {
        throw new TypeError(`unsupported yan guardian skill ${id}`);
    }

    const board = readSkillBlackboard(skill);
    const radius =
        id === "Skill" ? numeric(data.fields, "rangeRadius") : value(board, "range_radius");
    const multiplier = value(board, "atk_scale");
    assertNonnegativeNumber(radius, "flame radius");
    assertNonnegativeNumber(multiplier, "flame multiplier");

    return {
        id,
        radius,
        multiplier,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const talent = readTalentBlackboard(data);
    const targets = value(talent, "1.attack@max_target");
    const attributeScale = value(talent, "1.scale_attribute");
    const auraRadius = value(talent, "2.range_radius");
    const fragileRatio = value(talent, "2.damage_scale") - 1;
    const burnRatio = value(talent, "2.ep_damage_ratio");
    assertPositiveSafeInteger(targets, "attack targets");
    assertNonnegativeNumber(attributeScale, "attribute scale");
    assertNonnegativeNumber(auraRadius, "aura radius");
    assertNonnegativeNumber(fragileRatio, "elemental fragile ratio");
    assertNonnegativeNumber(burnRatio, "burn ratio");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        targets,
        attributeScale,
        auraRadius,
        fragileRatio,
        burnRatio,
        single: flame(data, "Skill"),
        splash: flame(data, "Skill_2"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
