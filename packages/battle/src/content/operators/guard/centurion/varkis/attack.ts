import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    createPrepared,
    faceTarget,
    type State,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import { strikeTargets } from "../../../common/attack.js";
import { selectTargets } from "../action.js";
import type { Varkis } from "./unit.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function strikeIfAlive(
    battle: BattleState,
    host: Ref<Varkis>,
    self: actions.Execution<State>,
    scale: number,
): BattleState {
    return canReceiveHp(battle, host) ? strikeTargets(battle, host, self, scale) : battle;
}

export const normal = {
    prepare: (battle, host) => ({
        state: battle,
        value: {
            hitType: "PHYSICAL",
            targets: selectTargets(battle, host.get(battle)!),
            timing: normalTiming,
            data: {},
        },
    }),
    onStart: faceTarget,
    output: (battle, host, self) => strikeIfAlive(battle, host, self, 1),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Varkis>,
    "prepare" | "onStart" | "output"
>;

export function createNormal() {
    return createPrepared<object, object, Varkis>({ ...slot, ...normal });
}
