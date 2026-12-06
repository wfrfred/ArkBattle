import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";
import { unlock, unlocked, type Configuration, type Unlock } from "./configuration.js";

export function selectCandidate(
    candidates: unknown,
    configuration: Configuration,
): JsonObject | undefined {
    let selected:
        | {
              readonly data: JsonObject;
              readonly condition: Unlock;
              readonly rank: number;
          }
        | undefined;

    for (const value of denseArray(candidates, "operator candidates")) {
        const data = record(value, "operator candidate");
        if (data.validModeIndices != null) {
            continue;
        }

        const rank = data.requiredPotentialRank;
        assertNonnegativeSafeInteger(rank, "candidate required potential rank");
        const condition = unlock(data.unlockCondition);
        if (rank > configuration.potential - 1 || !unlocked(condition, configuration)) {
            continue;
        }

        if (
            selected === undefined ||
            condition.elite > selected.condition.elite ||
            (condition.elite === selected.condition.elite &&
                (condition.level > selected.condition.level ||
                    (condition.level === selected.condition.level && rank > selected.rank)))
        ) {
            selected = { data, condition, rank };
        }
    }

    return selected?.data;
}
