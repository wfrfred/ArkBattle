import { parseBlackboard, type Blackboard } from "../../../../data/blackboard.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../../../data/json.js";
import { selectCandidate } from "./candidate.js";
import type { Configuration } from "./configuration.js";
import { selectParts, type ModuleStage } from "./module.js";

export interface Talent {
    readonly key: string;
    readonly rangeId: string | null;
    readonly blackboard: Blackboard;
}

function readTalent(key: string, candidate: JsonObject): Talent {
    return {
        key,
        rangeId:
            candidate.rangeId == null ? null : nonemptyString(candidate.rangeId, "talent range"),
        blackboard: parseBlackboard(candidate.blackboard, "talent blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        }),
    };
}

export function resolveTalents(
    character: JsonObject,
    configuration: Pick<Configuration, "elite" | "level" | "potential">,
    module: ModuleStage | null,
    recipient: "OPERATOR" | "TOKEN",
): readonly Talent[] {
    const slots =
        character.talents === null ? [] : denseArray(character.talents, "operator talents");
    const talents = new Map<string, JsonObject>();

    function merge(bundle: JsonObject) {
        const candidate = selectCandidate(bundle.candidates, configuration);
        if (candidate !== undefined) {
            talents.set(nonemptyString(candidate.prefabKey, "talent prefab key"), candidate);
        }
    }

    for (const slot of slots) {
        merge(record(slot, "operator talent"));
    }

    for (const part of selectParts(module, "TALENT", recipient)) {
        merge(record(part.addOrOverrideTalentDataBundle, "module talent bundle"));
    }

    return Array.from(talents, ([key, candidate]) => readTalent(key, candidate));
}
