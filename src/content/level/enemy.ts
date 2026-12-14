import type { UnitDefinition } from "../../core/battle/schedule/index.js";
import { assertNonnegativeSafeInteger } from "../../core/common/assert.js";
import { selectEnemyData, type EnemyData } from "../../data/enemy-database.js";
import { boolean, type JsonObject } from "../../data/json.js";
import * as crossbowmanParameters from "../enemies/crossbowman/parameters.js";
import * as crossbowman from "../enemies/crossbowman/unit.js";
import * as ghostLeaderParameters from "../enemies/ghost-leader/parameters.js";
import * as ghostLeader from "../enemies/ghost-leader/unit.js";
import * as houndParameters from "../enemies/hound/parameters.js";
import * as hound from "../enemies/hound/unit.js";
import * as slugParameters from "../enemies/originium-slug/parameters.js";
import * as slug from "../enemies/originium-slug/unit.js";
import type { EnemyResolver } from "./schedule.js";

export function readSpawnFacts(fields: JsonObject) {
    const notCountInTotal = fields.notCountInTotal;
    const lifePointLoss = fields.lifePointReduce === undefined ? 1 : fields.lifePointReduce;
    assertNonnegativeSafeInteger(lifePointLoss, "enemy lifePointReduce");

    return {
        notCountInTotal:
            notCountInTotal === undefined
                ? false
                : boolean(notCountInTotal, "enemy notCountInTotal"),
        lifePointLoss,
    };
}

function createDefinition(data: EnemyData): UnitDefinition {
    switch (data.id) {
        case houndParameters.enemyId:
        case houndParameters.proId:
            return hound.create(houndParameters.resolve(data));

        case crossbowmanParameters.enemyId:
            return crossbowman.create(crossbowmanParameters.resolve(data));

        case slugParameters.enemyId:
            return slug.create(slugParameters.resolve(data));

        case ghostLeaderParameters.enemyId:
            return ghostLeader.create(ghostLeaderParameters.resolve(data));

        default:
            throw new RangeError(`unsupported enemy content ${data.id}`);
    }
}

export function createEnemyResolver(database: ReadonlyMap<string, JsonObject>): EnemyResolver {
    return ({ id, level, overwrittenData }) => {
        const raw = database.get(id);
        if (raw === undefined) {
            throw new RangeError(`missing enemy database record ${id}`);
        }

        if (raw.Key !== id) {
            throw new TypeError(`enemy database record does not match requested ID ${id}`);
        }

        const data = selectEnemyData(raw, level, overwrittenData);

        return { definition: createDefinition(data), ...readSpawnFacts(data.fields) };
    };
}
