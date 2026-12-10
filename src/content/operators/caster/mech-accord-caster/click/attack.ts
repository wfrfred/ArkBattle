import { artsHit, paired } from "../attack.js";
import type { DroneSlots } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

export const normalTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormalVolley<P extends DroneSlots>(parameters: Parameters) {
    return paired<Click, P>(
        parameters,
        "projectile_chr_cammou",
        "projectile_chr_cammou_funnel",
        artsHit,
    );
}
