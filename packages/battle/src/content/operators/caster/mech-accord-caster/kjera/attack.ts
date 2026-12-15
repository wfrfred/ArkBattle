import { artsHit, paired } from "../attack.js";
import type { DroneSlots } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Kjera } from "./unit.js";

export const normalTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormalVolley<P extends DroneSlots>(parameters: Parameters) {
    return paired<Kjera, P>(
        parameters,
        "projectile_chr_kjera",
        "projectile_chr_kjera_funnel",
        artsHit,
    );
}
