import type { UnitDefinition } from "../../core/battle/schedule/index.js";
import { assertNonnegativeSafeInteger } from "../../core/common/assert.js";
import { selectEnemyData, type EnemyData } from "../../data/enemy-database.js";
import { boolean, type JsonObject } from "../../data/json.js";
import * as coalitionHoundParameters from "../enemies/coalition-hound/parameters.js";
import * as coalitionHound from "../enemies/coalition-hound/unit.js";
import * as crossbowmanParameters from "../enemies/crossbowman/parameters.js";
import * as crossbowman from "../enemies/crossbowman/unit.js";
import * as delegationSoldierParameters from "../enemies/delegation-soldier/parameters.js";
import * as delegationSoldier from "../enemies/delegation-soldier/unit.js";
import * as dorFailureParameters from "../enemies/dor-failure/parameters.js";
import * as dorFailure from "../enemies/dor-failure/unit.js";
import * as dorReplicaParameters from "../enemies/dor-replica/parameters.js";
import * as dorReplica from "../enemies/dor-replica/unit.js";
import * as ghostLeaderParameters from "../enemies/ghost-leader/parameters.js";
import * as ghostLeader from "../enemies/ghost-leader/unit.js";
import * as heavyDefenderParameters from "../enemies/heavy-defender/parameters.js";
import * as heavyDefender from "../enemies/heavy-defender/unit.js";
import * as houndParameters from "../enemies/hound/parameters.js";
import * as hound from "../enemies/hound/unit.js";
import * as infantryParameters from "../enemies/infantry/parameters.js";
import * as infantry from "../enemies/infantry/unit.js";
import * as militaryHoundParameters from "../enemies/military-hound/parameters.js";
import * as militaryHound from "../enemies/military-hound/unit.js";
import * as slugParameters from "../enemies/originium-slug/parameters.js";
import * as slug from "../enemies/originium-slug/unit.js";
import * as sarkazGreatswordsmanParameters from "../enemies/sarkaz-greatswordsman/parameters.js";
import * as sarkazGreatswordsman from "../enemies/sarkaz-greatswordsman/unit.js";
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
        case coalitionHoundParameters.enemyId:
            return coalitionHound.create(coalitionHoundParameters.resolve(data));

        case crossbowmanParameters.enemyId:
            return crossbowman.create(crossbowmanParameters.resolve(data));

        case delegationSoldierParameters.enemyId:
        case delegationSoldierParameters.veteranId:
            return delegationSoldier.create(delegationSoldierParameters.resolve(data));

        case dorFailureParameters.enemyId:
        case dorFailureParameters.alphaId:
            return dorFailure.create(dorFailureParameters.resolve(data));

        case dorReplicaParameters.enemyId:
            return dorReplica.create(dorReplicaParameters.resolve(data));

        case ghostLeaderParameters.enemyId:
            return ghostLeader.create(ghostLeaderParameters.resolve(data));

        case heavyDefenderParameters.enemyId:
        case heavyDefenderParameters.leaderId:
        case heavyDefenderParameters.centurionId:
            return heavyDefender.create(heavyDefenderParameters.resolve(data));

        case houndParameters.enemyId:
        case houndParameters.proId:
            return hound.create(houndParameters.resolve(data));

        case infantryParameters.enemyId:
            return infantry.create(infantryParameters.resolve(data));

        case militaryHoundParameters.enemyId:
        case militaryHoundParameters.advancedId:
            return militaryHound.create(militaryHoundParameters.resolve(data));

        case sarkazGreatswordsmanParameters.enemyId:
        case sarkazGreatswordsmanParameters.leaderId:
            return sarkazGreatswordsman.create(sarkazGreatswordsmanParameters.resolve(data));

        case slugParameters.enemyId:
            return slug.create(slugParameters.resolve(data));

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
