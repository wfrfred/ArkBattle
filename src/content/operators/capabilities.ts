import { calculateOffset } from "../../core/battle/blocking/index.js";
import { blocker as blocking, sides } from "../../core/unit/capability/blocking/index.js";
import type { Operator } from "./operator.js";

export function deployable(): Operator["definition"]["deployable"] {
    return { retreatRestrictions: [], refund: { rate: 0.5, limit: "BASE_COST" } };
}

export function blocker(capacity: number): Operator["definition"]["blocker"] {
    return {
        calculateOffset,
        capacity,
        rule: blocking.ground,
        restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
    };
}
