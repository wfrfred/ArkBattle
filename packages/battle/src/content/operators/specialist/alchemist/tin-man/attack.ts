import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import {
    createNormal as createAlchemyAttack,
    normal as alchemyNormal,
    type ThrowSample,
} from "../attack.js";
import type { Tinman } from "./unit.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};

const projectile = { id: "projectile_chr_tinman", speedPerSecond: 5 };

export function normal<E extends ThrowSample>() {
    return alchemyNormal<Tinman, E>(projectile, timing);
}

export function createNormal() {
    return createAlchemyAttack<Tinman>(projectile, timing);
}
