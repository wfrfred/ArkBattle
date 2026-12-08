import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior } from "../action.js";
import { attachment } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Papyrus } from "./unit.js";

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 47,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-heal",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

export function normal<E extends object>(parameters: Parameters) {
    return behavior<E, Papyrus>(
        {
            projectileId: "papyrus/healing-chain",
            chain: parameters.chain,
            healingScale: 1,
            attach: attachment(parameters.talent, 1),
        },
        timing,
    );
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, object, Papyrus>({ ...slot, ...normal<object>(parameters) });
}
