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

export const enemyId = "enemy_1376_ltndru";

export const proId = "enemy_1376_ltndru_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const layers = [...data.layers].reverse();
    const sp = readSpData(data);
    const skill = denseArray(layers.find((layer) => layer.skills != null)?.skills, "enemy skills")
        .map((item) => record(item, "enemy skill"))
        .find((item) => item.prefabKey === "aoeAttack");
    if (
        sp.spType !== "INCREASE_WHEN_ATTACK" ||
        sp.increment !== 1 ||
        skill?.cooldown !== 0 ||
        skill.initCooldown !== 0
    ) {
        throw new TypeError("unsupported aoeAttack configuration");
    }

    const spCost = numeric(skill, "spCost");
    assertPositiveSafeInteger(spCost, "enemy skill cost");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        spCost,
        capacity: numeric(sp, "maxSp"),
        initial: numeric(sp, "initSp"),
        increment: sp.increment,
    };
}

export type Parameters = ReturnType<typeof resolve>;
