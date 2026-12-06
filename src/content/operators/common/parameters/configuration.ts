import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";

export interface Configuration {
    readonly elite: 0 | 1 | 2;
    readonly level: number;
    readonly potential: 1 | 2 | 3 | 4 | 5 | 6;
    readonly trust: number;
    readonly module: { readonly id: string; readonly level: 1 | 2 | 3 } | null;
}

export interface SkillSelection {
    readonly skillIndex: number;
    readonly skillLevel: number;
}

export interface Unlock {
    readonly elite: Configuration["elite"];
    readonly level: number;
}

export function selectPhase(character: JsonObject, elite: Configuration["elite"]): JsonObject {
    assertNonnegativeSafeInteger(elite, "operator elite");

    if (elite > 2) {
        throw new RangeError("operator configuration is outside its supported range");
    }

    const selected = denseArray(character.phases, "operator phases")[elite];
    if (selected === undefined) {
        throw new RangeError("operator does not have the selected elite phase");
    }

    return record(selected, "operator phase");
}

function parseElite(value: unknown): Configuration["elite"] {
    switch (value) {
        case "PHASE_0":
            return 0;

        case "PHASE_1":
            return 1;

        case "PHASE_2":
            return 2;

        default:
            throw new TypeError(`unknown elite phase ${String(value)}`);
    }
}

export function parseUnlock(value: unknown): Unlock {
    const condition = record(value, "unlock condition");
    const phase = parseElite(condition.phase);
    const level = condition.level;
    assertNonnegativeSafeInteger(level, "unlock level");

    return { elite: phase, level };
}

export function isUnlocked(
    condition: Unlock,
    configuration: Pick<Configuration, "elite" | "level">,
): boolean {
    return (
        configuration.elite > condition.elite ||
        (configuration.elite === condition.elite && configuration.level >= condition.level)
    );
}
