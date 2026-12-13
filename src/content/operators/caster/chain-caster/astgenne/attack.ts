import {
    createPrepared,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { slow, type Chain } from "../projectile.js";
import { behavior, type Round } from "../attack.js";
import type { Astgenne } from "./unit.js";
import type { Parameters } from "./parameters.js";

export function projectile(chain: Chain) {
    return { chain, speedPerSecond: 8, hitOnStop: true, attachments: [slow(chain.sluggishTicks)] };
}

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 69,
    triggers: [{ type: "RELEASE", offsetTicks: 22 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Astgenne>,
    "id" | "normalAttack" | "applyWay" | "period" | "initialize"
>;

export function normal<R extends Round>(parameters: Parameters) {
    return behavior<Astgenne, R>({
        projectileId: "projectile_chr_halo",
        ...projectile(parameters.chain),
        attackScale: 1,
        maxRoots: 1,
        waitForShots: true,
        timing,
    });
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, Round, Astgenne>({
        ...slot,
        ...normal<Round>(parameters),
    });
}
