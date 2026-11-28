import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as projectiles from "../../../core/projectile/index.js";
import type { Projectile } from "../../../core/projectile/index.js";
import { isAlive, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";

export interface State {
    readonly target: Ref<Unit & Vitality>;
    readonly hitAttempted: boolean;
}

export function traceTargetOnce<S extends State, T extends object>(
    battle: BattleState,
    self: Projectile<S> & T,
    invoke: (battle: BattleState, self: Projectile<S> & T, target: Unit & Vitality) => BattleState,
): BattleState {
    const reference = projectiles.ref(self);
    if (self.state.hitAttempted) {
        return battle;
    }

    const target = self.state.target.get(battle);
    if (target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
        return battle;
    }

    battle = projectiles.update(battle, reference, {
        state: { ...self.state, hitAttempted: true },
    });

    return invoke(battle, reference.get(battle)!, target);
}
