import { compose, optional, type Change } from "../unit/change.js";
import { removeHook, setHook } from "../unit/hook.js";
import { update as updateUnit } from "../unit/operations.js";

import type { State as BattleState } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import { forHost, reconcile, ref, type Definition } from "../effect/index.js";
import * as vitality from "../unit/capability/vitality/index.js";
import * as elemental from "../unit/capability/elemental/index.js";
import * as shiftable from "../unit/capability/shifting/shiftable.js";
import * as targetable from "../unit/capability/targetable/capability.js";
import type { Unit } from "../unit/index.js";
import { untargetableRestriction } from "./visibility.js";
import { isSleeping } from "./abnormal/sleep.js";
import { hasEffectiveEffect, isEffectiveEffect } from "./abnormal/rules.js";

export {
    BARRIER,
    dodge,
    damageBlockOnce,
    barrier,
    isBarrier,
    setBarrierAmount,
    shelter,
    fragile,
    damageReduction,
    type BarrierState,
    type BarrierEffect,
    type BarrierDefinition,
    type DamageProtectionHost,
    type DodgeDefinition,
    type DamageBlockOnceDefinition,
    type ShelterDefinition,
    type FragileType,
    type FragileDefinition,
    type DamageReductionDefinition,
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

export type UnbalanceImmunityDefinition = Definition<object, Unit & shiftable.Shiftable>;

export const unbalanceImmunity: UnbalanceImmunityDefinition = {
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

export type InvincibleDefinition = Definition<object, Unit & targetable.Targetable>;

export const invincible: InvincibleDefinition = {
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

export type UndeadDefinition = Definition<object, Unit & vitality.Vitality>;

export const undead: UndeadDefinition = {
    id: "protection/undead",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const reference = ref(self);

        return updateUnit(
            battle,
            self.ref.host,
            setHook(vitality.lossCommitting, {
                id: `@effect/${self.id}/undead`,
                priority: -10000,
                accepts(current) {
                    const effect = reference.get(current);

                    return effect !== undefined && isEffectiveEffect(current, effect);
                },
                invoke(current, context, pending) {
                    const unit = context.request.target.get(current)!;
                    const maxMinusHp = vitality.resolveMaxMinusHp(
                        unit.definition.vitality,
                        unit.vitality,
                    );

                    return {
                        state: current,
                        value: {
                            hp: Math.max(1, pending.hp),
                            minusHp:
                                maxMinusHp > 0
                                    ? Math.min(pending.minusHp, Math.max(0, maxMinusHp - 1))
                                    : pending.minusHp,
                        },
                    };
                },
            }),
        );
    },
    onDisable: (battle, self) =>
        updateUnit(
            battle,
            self.ref.host,
            removeHook(vitality.lossCommitting, `@effect/${self.id}/undead`),
        ),
};

export function isUndead(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, undead);
}

export type HealFreeDefinition = Definition<object, Unit>;

export const healFree: HealFreeDefinition = {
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
