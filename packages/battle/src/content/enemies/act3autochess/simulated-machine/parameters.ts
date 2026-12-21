import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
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
    readNamedSkill,
    readSingleSkill,
    readSkillBlackboard,
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { enemyId as armorId } from "../impact-machine/parameters.js";
import { enemyId as swarmId } from "../swarm-machine/parameters.js";

export const enemyIds = ["enemy_9029_acfnc", "enemy_9029_acfnc_2"] as const;

function ratio(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertNonnegativeNumber(amount, key);

    if (amount > 1) {
        throw new RangeError(`${key} exceeds 1`);
    }

    return amount;
}

function enhanced(data: EnemyData, talent: Blackboard, capacity: number, reduction: number) {
    const launch = readNamedSkill(data, "LaunchArmor");
    const summon = readNamedSkill(data, "SkSummonArmor");
    const board = readSkillBlackboard(summon);
    const cost = numeric(summon, "spCost");
    assertPositiveSafeInteger(cost, "SkSummonArmor cost");
    const hits = value(talent, "Summon.attack@hit_times");
    assertPositiveSafeInteger(hits, "hit_times");

    if (
        launch.priority !== 0 ||
        launch.spCost !== 0 ||
        summon.priority !== 0 ||
        summon.cooldown !== 0 ||
        summon.initCooldown !== 0 ||
        cost > capacity ||
        board.find(({ key }) => key === "enemy_key")?.valueStr !== armorId ||
        value(board, "damage_scale") !== reduction
    ) {
        throw new TypeError("unsupported armor configuration");
    }

    return {
        hits,
        attenuation: ratio(talent, "Summon.attack@chain.atk_scale"),
        cost,
        initialTicks: secondsToTicks(numeric(launch, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(launch, "cooldown")),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const reduction = ratio(talent, "Armor.damage_scale");
    const sp = readSpData(data);
    const capacity = numeric(sp, "maxSp");
    const initial = numeric(sp, "initSp");
    assertPositiveSafeInteger(capacity, "maxSp");
    assertNonnegativeSafeInteger(initial, "initSp");
    const skill = (id === enemyIds[0] ? readSingleSkill : readNamedSkill)(data, "SommonSquad");
    const board = readSkillBlackboard(skill);
    const cost = numeric(skill, "spCost");
    assertNonnegativeSafeInteger(cost, "SommonSquad cost");

    if (
        sp.spType !== "INCREASE_WITH_TIME" ||
        initial > capacity ||
        cost > capacity ||
        skill.priority !== 0 ||
        skill.initCooldown !== 0 ||
        talent.find(({ key }) => key === "Summon.enemy_key")?.valueStr !== swarmId ||
        board.find(({ key }) => key === "enemy_key")?.valueStr !== swarmId ||
        value(board, "cnt") !== 4 ||
        value(board, "offset_bound") !== 0 ||
        value(board, "batch_max_target") !== 2 ||
        value(board, "max_target") !== 1
    ) {
        throw new TypeError(`unsupported ${id} squad configuration`);
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        sp: {
            initial,
            capacity,
            recovery: { type: "TIME" as const },
            recoverySpeed: { default: numeric(sp, "increment"), min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
        squad: { cost, cooldownTicks: secondsToTicks(numeric(skill, "cooldown")) },
        reduction,
        threshold: id === enemyIds[0] ? ratio(talent, "Armor.hp_ratio") : null,
        enhanced: id === enemyIds[1] ? enhanced(data, talent, capacity, reduction) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Enhanced = NonNullable<Parameters["enhanced"]>;
