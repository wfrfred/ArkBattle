import {
    createPrepared,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior, type Round } from "../attack.js";
import type { Chain } from "../projectile.js";
import type { Parameters } from "./parameters.js";
import { attachments } from "./talent.js";
import type { Passenger } from "./unit.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 70,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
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
    PreparedAttackDefinition<object, object, Passenger>,
    "id" | "normalAttack" | "applyWay" | "period" | "initialize"
>;

export function projectile(chain: Chain, analysis: Parameters["analysis"]) {
    return {
        chain,
        speedPerSecond: 15,
        hitOnStop: false,
        attachments: attachments(chain.sluggishTicks, analysis),
        maxRoots: 1,
        waitForShots: true,
    };
}

export function normal<R extends Round>(parameters: Parameters) {
    return behavior<Passenger, R>({
        ...projectile(parameters.chain, parameters.analysis),
        projectileId: "projectile_chr_pasngr",
        attackScale: 1,
        timing,
    });
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, Round, Passenger>({ ...slot, ...normal<Round>(parameters) });
}
