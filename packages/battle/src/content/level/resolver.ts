import type { UnitDefinition } from "../../core/battle/schedule/index.js";
import { selectEnemyData, type EnemyData } from "../../data/enemy-database.js";
import { boolean, type JsonObject } from "../../data/json.js";
import type { Lookup } from "../enemies/common/summon.js";
import { readLifePointLoss } from "../enemies/common/parameters.js";
import type { EnemyResolver } from "./schedule.js";

export type EnemyIds = { readonly enemyId: string } | { readonly enemyIds: readonly string[] };

export function supportedIds(parameters: EnemyIds): readonly string[] {
    return "enemyIds" in parameters ? parameters.enemyIds : [parameters.enemyId];
}

export type EnemyFactory = (data: EnemyData, lookup: Lookup) => UnitDefinition;

export function readSpawnFacts(fields: JsonObject) {
    const notCountInTotal = fields.notCountInTotal;

    return {
        notCountInTotal:
            notCountInTotal === undefined
                ? false
                : boolean(notCountInTotal, "enemy notCountInTotal"),
        lifePointLoss: readLifePointLoss(fields),
    };
}

export function createSpawnResolver(
    database: Pick<ReadonlyMap<string, JsonObject>, "get">,
    createDefinition: EnemyFactory,
): EnemyResolver {
    function record(id: string): JsonObject {
        const raw = database.get(id);
        if (raw === undefined) {
            throw new RangeError(`missing enemy database record ${id}`);
        }

        if (raw.Key !== id) {
            throw new TypeError(`enemy database record does not match requested ID ${id}`);
        }

        return raw;
    }

    const lookup: Lookup = (id) => selectEnemyData(record(id), 0);

    return ({ id, level, overwrittenData }) => {
        const data = selectEnemyData(record(id), level, overwrittenData);

        return { definition: createDefinition(data, lookup), ...readSpawnFacts(data.fields) };
    };
}
