import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";

export const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 40,
    minScale: 0.1,
    maxScale: null,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
};
