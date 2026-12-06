import { parseBlackboard, type Blackboard } from "../../../../data/blackboard.js";
import { record, type JsonObject } from "../../../../data/json.js";
import { selectCandidate } from "./candidate.js";
import type { Configuration } from "./configuration.js";
import { selectParts, type ModuleStage } from "./module.js";

export function resolveTrait(
    source: unknown,
    configuration: Pick<Configuration, "elite" | "level" | "potential">,
    module: ModuleStage | null,
): Blackboard {
    const entries = new Map<string, Blackboard[number]>();

    function merge(bundle: JsonObject) {
        const candidate = selectCandidate(bundle.candidates, configuration);
        if (candidate === undefined) {
            return;
        }
        for (const entry of parseBlackboard(candidate.blackboard, "trait blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        })) {
            entries.set(entry.key, entry);
        }
    }

    if (source !== null) {
        merge(record(source, "operator trait"));
    }
    for (const part of selectParts(module, "TRAIT", "OPERATOR")) {
        merge(record(part.overrideTraitDataBundle, "module trait bundle"));
    }

    return [...entries.values()];
}
