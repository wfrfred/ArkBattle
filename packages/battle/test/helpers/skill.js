import { ref as skillRef } from "../../dist/core/unit/capability/skill/index.js";
import { attribute } from "./attribute.js";

export function definition(input = {}) {
    return ({
        id: "skill-fixture",
        initialize: battle => ({ state: battle, value: {} }),
        sp: {
            initial: 2, cost: attribute(2, 1), maxCharges: 1,
            recovery: { type: "TIME" },
            recoverySpeed: attribute(1),
            recoveryMultiplier: attribute(1),
        },
        activation: {
            trigger: "MANUAL", startup: null, ignoreRestrictions: [], initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 30 } }),
        },
        ...input,
    });
}

export function ref(unit) {
    return skillRef(unit.skill);
}
