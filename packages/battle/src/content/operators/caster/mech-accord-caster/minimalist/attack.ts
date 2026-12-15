import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { artsHit, paired } from "../attack.js";
import type { DroneSlots } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Minimalist } from "./unit.js";

export const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    minScale: 0.1,
    maxScale: null,
};

export function createNormalVolley(parameters: Parameters) {
    return paired<Minimalist, DroneSlots>(
        parameters,
        "projectile_chr_malist",
        "projectile_chr_malist_funnel",
        artsHit,
    );
}
