import type { JsonObject } from "../../data/json.js";
import * as crossbowmanParameters from "../enemies/crossbowman/parameters.js";
import * as crossbowman from "../enemies/crossbowman/unit.js";
import * as ghostLeaderParameters from "../enemies/ghost-leader/parameters.js";
import * as ghostLeader from "../enemies/ghost-leader/unit.js";
import * as houndParameters from "../enemies/hound/parameters.js";
import * as hound from "../enemies/hound/unit.js";
import * as slugParameters from "../enemies/originium-slug/parameters.js";
import * as slug from "../enemies/originium-slug/unit.js";
import type { EnemyResolver } from "./schedule.js";

export function createEnemyResolver(database: ReadonlyMap<string, JsonObject>): EnemyResolver {
    return ({ id, level, overwrittenData }) => {
        const raw = database.get(id);
        if (raw === undefined) {
            throw new RangeError(`missing enemy database record ${id}`);
        }

        if (raw.Key !== id) {
            throw new TypeError(`enemy database record does not match requested ID ${id}`);
        }

        const configuration = { level, overwrittenData };

        switch (id) {
            case houndParameters.enemyId:
            case houndParameters.proId: {
                const parameters = houndParameters.resolve(configuration, raw);

                return { ...parameters, definition: hound.create(parameters) };
            }

            case crossbowmanParameters.enemyId: {
                const parameters = crossbowmanParameters.resolve(configuration, raw);

                return { ...parameters, definition: crossbowman.create(parameters) };
            }

            case slugParameters.enemyId: {
                const parameters = slugParameters.resolve(configuration, raw);

                return { ...parameters, definition: slug.create(parameters) };
            }

            case ghostLeaderParameters.enemyId: {
                const parameters = ghostLeaderParameters.resolve(configuration, raw);

                return { ...parameters, definition: ghostLeader.create(parameters) };
            }

            default:
                throw new RangeError(`unsupported enemy content ${id}`);
        }
    };
}
