import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { record } from "../../../../data/json.js";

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
    readonly elite: number;
    readonly level: number;
}

function elite(value: unknown): number {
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

export function unlock(value: unknown): Unlock {
    const condition = record(value, "unlock condition");
    const phase = elite(condition.phase);
    const level = condition.level;
    assertNonnegativeSafeInteger(level, "unlock level");

    return { elite: phase, level };
}

export function unlocked(condition: Unlock, configuration: Configuration): boolean {
    return (
        configuration.elite > condition.elite ||
        (configuration.elite === condition.elite && configuration.level >= condition.level)
    );
}
