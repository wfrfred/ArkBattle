import { createPrepared, type ScaledAttackTiming } from "../../../../common/actions/attack.js";

import { impact, normalDefinition } from "../action.js";
import type { Leto } from "./unit.js";

const ranged: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
    minScale: 0.1,
    maxScale: null,
};

export const combatTiming: ScaledAttackTiming = {
    ...ranged,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
};

export function createNormal(rangedScale: number) {
    return createPrepared(
        normalDefinition<Leto>(
            {
                id: "normal-attack",
                type: "PHYSICAL",
                count: 1,
                meleeTiming: combatTiming,
                rangedTiming: ranged,
                rangedScale,
                projectileId: "projectile_chr_leto",
                projectileSpeed: 10,
            },
            impact,
        ),
    );
}
