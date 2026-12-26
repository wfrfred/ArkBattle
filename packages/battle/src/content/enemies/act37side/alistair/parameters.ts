import {
    assertPositiveNumber,
    assertPositiveSafeInteger,
    assertSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { SpPoolDefinition } from "../../../../core/unit/capability/skill/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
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
import { summon, type Lookup } from "../../common/summon.js";
import * as equipment from "../londinium-equipment/parameters.js";
import { create } from "../londinium-equipment/unit.js";

export const enemyId = "enemy_9032_aclionk";

function positive(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveNumber(amount, key);

    return amount;
}

function mode(data: EnemyData, suffix: "" | "A", capacity: number) {
    const equipId = `equip${suffix}`;
    const storeId = `store${suffix}`;
    const equip = readNamedSkill(data, equipId);
    const store = readNamedSkill(data, storeId);
    const drop = readSkillBlackboard(equip);
    const activate = readSkillBlackboard(store);
    const cost = numeric(equip, "spCost");
    const count = suffix === "" ? 1 : positive(activate, "max_target");
    const reduction = positive(activate, "damage_resistance");
    assertPositiveSafeInteger(cost, "equip cost");
    assertPositiveSafeInteger(count, "store target count");

    if (
        equip.priority !== 1 ||
        store.priority !== 0 ||
        store.spCost !== 0 ||
        cost > capacity ||
        [equip, store].some((skill) => skill.initCooldown !== 0 || skill.cooldown !== 0) ||
        drop.find((entry) => entry.key === "projectile_range")?.valueStr !== "x-5" ||
        (suffix === "A" && value(drop, "max_target") !== 1) ||
        reduction > 1
    ) {
        throw new TypeError("unsupported Alistair equipment skills");
    }

    return {
        equip: { id: equipId, cost, multiplier: positive(drop, "atk_scale") },
        store: {
            id: storeId,
            count,
            reduction,
            barrier: positive(activate, "dynamic"),
            multiplier: positive(activate, "atk_scale"),
        },
    };
}

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const raw = readSpData(data);
    const suicide = readNamedSkill(data, "Suicide");
    const board = readSkillBlackboard(suicide);
    const delta = value(board, "value");
    assertSafeInteger(delta, "Suicide life point change");
    const threshold = positive(talent, "advance.hp_ratio");
    if (
        data.fields.applyWay !== "RANGED" ||
        raw.spType !== "INCREASE_WITH_TIME" ||
        threshold > 1 ||
        suicide.priority !== 5 ||
        suicide.spCost !== 0
    ) {
        throw new TypeError("unsupported Alistair configuration");
    }

    const sp: SpPoolDefinition = {
        capacity: numeric(raw, "maxSp"),
        initial: numeric(raw, "initSp"),
        recovery: { type: "TIME" },
        recoverySpeed: { default: numeric(raw, "increment"), min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
    const drops = equipment.enemyIds.map((key) => {
        const child = lookup(key);

        return summon(child, create(equipment.resolve(child)), "NONE");
    });

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        sp,
        drops,
        threshold,
        defenseBonus: positive(talent, "advance.def"),
        resistanceBonus: positive(talent, "advance.magic_resistance"),
        modes: [mode(data, "", sp.capacity), mode(data, "A", sp.capacity)] as const,
        suicide: {
            initialTicks: secondsToTicks(numeric(suicide, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(suicide, "cooldown")),
            multiplier: positive(board, "atk_scale"),
            delta,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Mode = Parameters["modes"][number];
