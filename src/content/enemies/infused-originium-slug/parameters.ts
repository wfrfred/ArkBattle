import { assertNonnegativeNumber } from "../../../core/common/assert.js";
import { parseBlackboard, value } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1021_bslime";

function readBlastScale({ layers }: EnemyData): number {
    const key = "boom.atk_scale";
    let scale: number | undefined;

    for (const layer of layers) {
        if (layer.talentBlackboard == null) {
            continue;
        }

        const board = parseBlackboard(layer.talentBlackboard, "enemy talentBlackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: true,
        });
        if (board.some((entry) => entry.key === key)) {
            scale = value(board, key);
        }
    }

    assertNonnegativeNumber(scale, key);

    return scale;
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        blastScale: readBlastScale(data),
    };
}

export type Parameters = ReturnType<typeof resolve>;
