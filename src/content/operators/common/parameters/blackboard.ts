import type { BlackboardEntry } from "../../../../data/blackboard.js";

export type Blackboard = readonly BlackboardEntry[];

export function value(blackboard: Blackboard, key: string): number {
    const entry = blackboard.find((item) => item.key === key);
    if (entry?.valueStr !== null) {
        throw new TypeError(`expected numeric blackboard value for ${key}`);
    }

    return entry.value;
}
