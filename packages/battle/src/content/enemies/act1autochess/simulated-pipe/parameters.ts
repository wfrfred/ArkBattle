import {
    assertNonnegativeNumber,
    assertPositiveNumber,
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
    readSingleSkill,
    readSkillBlackboard,
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { enemyId as echoId } from "../reverberation/parameters.js";

export const stringId = "enemy_9022_acdumm";

export const enemyIds = ["enemy_9021_acduml", "enemy_9021_acduml_2", stringId] as const;

function ratio(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertNonnegativeNumber(amount, key);

    if (amount > 1) {
        throw new RangeError(`${key} exceeds 1`);
    }

    return amount;
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const string = id === stringId;
    const talent = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "1");
    const board = readSkillBlackboard(skill);
    const sp = readSpData(data);
    const cost = numeric(skill, "spCost");
    const capacity = numeric(sp, "maxSp");
    const initial = numeric(sp, "initSp");
    assertPositiveSafeInteger(cost, "spCost");
    assertPositiveSafeInteger(capacity, "maxSp");

    if (
        talent.find(({ key }) => key === "1.enemy_key")?.valueStr !== echoId ||
        data.fields.rangeRadius !== -1 ||
        skill.priority !== 0 ||
        value(board, "range_radius") !== (string ? 1.6 : 0.8) ||
        sp.spType !== "INCREASE_WITH_TIME" ||
        cost > capacity ||
        initial > capacity
    ) {
        throw new TypeError(`unsupported ${id} configuration`);
    }

    function interval(band: "high" | "low") {
        const key = `1.${string ? "acdumm" : "acduml"}_t_1[${band}_hp].interval`;
        const seconds = value(talent, key);
        assertPositiveNumber(seconds, key);

        return secondsToTicks(seconds);
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        threshold: ratio(talent, "1.hp_ratio"),
        highTicks: interval("high"),
        lowTicks: interval("low"),
        dodge: string ? null : ratio(talent, "1.prob"),
        sp: {
            initial,
            capacity,
            recovery: { type: "TIME" as const },
            recoverySpeed: { default: numeric(sp, "increment"), min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
        cost,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        epRatio: ratio(board, "ep_damage_ratio"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
