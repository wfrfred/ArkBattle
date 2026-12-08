import { compose, optional, type Change } from "../unit/change.js";
import { update as updateUnit } from "../unit/operations.js";

import type { State as BattleState } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import { forHost, reconcile, type Definition } from "../effect/index.js";
import * as vitality from "../unit/capability/vitality/index.js";
import * as elemental from "../unit/capability/elemental/index.js";
import * as shiftable from "../unit/capability/shifting/shiftable.js";
import * as targetable from "../unit/capability/targetable/capability.js";
import type { Unit } from "../unit/index.js";
import { untargetableRestriction } from "./visibility.js";
import { isSleeping } from "./abnormal/sleep.js";

export {
    BARRIER,
    dodge,
    barrier,
    isBarrier,
    setBarrierAmount,
    shelter,
    fragile,
    artsFragile,
    type BarrierState,
} from "./protection/damage.js";

export const invincibleRestriction: targetable.Restriction = {
    allows: untargetableRestriction.allows,
};

export const invincibleHpDamageRestriction: vitality.Restriction = {
    allows: (_battle, { request }) => request.nature === "LOSS",
};

export const invincibleEpDamageRestriction: elemental.DamageRestriction = {
    allows: () => false,
};

const forceImmunity: shiftable.Restriction = { allows: () => false };

export const unbalanceImmunity: Definition<object, Unit & shiftable.Shiftable> = {
    id: "protection/unbalance-immunity",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            shiftable.setRestriction({
                id: `@effect/${self.id}/unbalance-immunity`,
                group: null,
                value: forceImmunity,
            }),
        );
    },
    onDisable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            shiftable.removeRestriction(`@effect/${self.id}/unbalance-immunity`),
        );
    },
};

export const invincible: Definition<object, Unit & targetable.Targetable> = {
    id: "protection/invincible",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const id = `@effect/${self.id}/invincible`;

        state = updateUnit(
            state,
            self.ref.host,
            compose(
                targetable.setRestriction({ id, value: invincibleRestriction, group: null }),
                receptionRestrictions(id, true),
            ),
        );

        return reconcile(state, self.ref.host);
    },
    onDisable(state, self) {
        const id = `@effect/${self.id}/invincible`;

        state = updateUnit(
            state,
            self.ref.host,
            compose(targetable.removeRestriction(id), receptionRestrictions(id, false)),
        );

        return reconcile(state, self.ref.host);
    },
};

export function isInvincible(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        isSleeping(battle, host) ||
        forHost(battle, host).some(
            (effect) => effect.definition === invincible && effect.lifecycle === "ACTIVE",
        )
    );
}

export const healFree: Definition<object, Unit> = {
    id: "protection/heal-free",
    group: null,
    initialize: () => ({}),
};

function receptionRestrictions(id: string, enabled: boolean): Change<Unit> {
    return compose(
        optional(
            elemental.hasElemental,
            enabled
                ? elemental.setRestriction("damageRestrictions", {
                      id,
                      value: invincibleEpDamageRestriction,
                      group: null,
                  })
                : elemental.removeRestriction("damageRestrictions", id),
        ),
        optional(
            vitality.hasVitality,
            enabled
                ? vitality.setRestriction({ id, value: invincibleHpDamageRestriction, group: null })
                : vitality.removeRestriction(id),
        ),
    );
}
