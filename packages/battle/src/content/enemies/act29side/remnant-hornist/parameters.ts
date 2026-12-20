import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSpData,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1373_ltnhor";

export const proId = "enemy_1373_ltnhor_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const layers = [...data.layers].reverse();
    const sp = readSpData(data);
    const skill = denseArray(layers.find((layer) => layer.skills != null)?.skills, "enemy skills")
        .map((item) => record(item, "enemy skill"))
        .find((item) => item.prefabKey === "attackTwoTarget");
    if (
        sp.spType !== "INCREASE_WITH_TIME" ||
        sp.increment !== 0 ||
        skill?.cooldown !== 0 ||
        skill.initCooldown !== 0
    ) {
        throw new TypeError("unsupported attackTwoTarget configuration");
    }

    const spCost = numeric(skill, "spCost");
    assertPositiveSafeInteger(spCost, "enemy skill cost");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        spCost,
        capacity: numeric(sp, "maxSp"),
        initial: numeric(sp, "initSp"),
        increment: sp.increment,
    };
}

export type Parameters = ReturnType<typeof resolve>;
