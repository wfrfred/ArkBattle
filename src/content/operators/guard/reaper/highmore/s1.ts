import { createDoubleStrike } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Highmore } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return createDoubleStrike<Highmore>(skill, normalTiming, {
        ...normalTiming,
        triggers: [
            { type: "RELEASE", offsetTicks: 15 },
            { type: "RELEASE", offsetTicks: 16 },
        ],
    });
}
