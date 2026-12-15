import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior } from "../action.js";
import type { Chain } from "../projectile.js";
import type { Parameters } from "./parameters.js";
import type { Ukusik } from "./unit.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 85,
    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
    minScale: 0.1,
    maxScale: 1,
};

export function healingChain(parameters: Parameters, extraTargets = 0): Chain {
    const { talent } = parameters;

    return {
        ...parameters.chain,
        maxTargets: parameters.chain.maxTargets + extraTargets,
        ...(talent === null
            ? { freeTarget: null }
            : {
                  freeTarget: {
                      matches: (source, target) => source.ref === target.ref,
                      exemptionsAfter: 1,
                  },
                  recipientMultiplier: (source, target) => (source === target ? talent : 1),
              }),
    };
}

export function createAttack(parameters: Parameters, id = "normal-heal", extraTargets = 0) {
    return createPrepared<object, object, Ukusik>({
        id,
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
        ...behavior<object, Ukusik>(
            {
                projectileId: "projectile_chr_turdus",
                chain: healingChain(parameters, extraTargets),
                healingScale: 1,
                attach: (battle) => battle,
            },
            timing,
        ),
    });
}
