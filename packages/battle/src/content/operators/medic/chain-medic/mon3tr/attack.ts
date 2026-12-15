import type { State } from "../../../../../core/battle/index.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior } from "../action.js";
import type { Chain } from "../projectile.js";
import { normalTargets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { ownsReconstruction } from "./summons/identity.js";
import type { Mon3tr } from "./unit.js";

export const slot = {
    id: "normal-heal",
    normalAttack: true,
    applyWay: "NONE",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: State) => ({ state: battle, value: {} }),
} as const;

export function timing(offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 85,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export function healingChain(
    { maxTargets, jumpMultiplier, exemptionsAfter }: Parameters["chain"],
    matches: NonNullable<Chain["freeTarget"]>["matches"] = ownsReconstruction,
): Chain {
    return {
        maxTargets,
        jumpMultiplier,
        freeTarget: { matches, exemptionsAfter },
        healFreeException: ownsReconstruction,
    };
}

export function select(battle: State, source: Mon3tr) {
    return normalTargets(battle, source, ownsReconstruction);
}

export function normal<E extends object>(parameters: Parameters) {
    return behavior<E, Mon3tr>(
        {
            projectileId: "projectile_chr_monstr",
            chain: healingChain(parameters.chain),
            healingScale: 1,
            attach: (battle) => battle,
        },
        timing(17),
        select,
    );
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, object, Mon3tr>({ ...slot, ...normal<object>(parameters) });
}
