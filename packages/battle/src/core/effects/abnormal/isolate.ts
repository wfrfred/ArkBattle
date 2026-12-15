import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { reconcile, type Definition } from "../../effect/index.js";
import type { Restriction } from "../../restriction.js";
import { compose, type Change } from "../../unit/change.js";
import { update } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import { createInvincibilityRestrictions } from "../protection/invincibility-restrictions.js";
import { blockableDenial } from "./block-free.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";
import { hasEffectiveEffect, immunity, type ImmunityDefinition } from "./rules.js";

export type IsolateDefinition = Definition<object, Unit>;

const isolateRestriction: Restriction<unknown> = { allows: () => false };

const isolateInvincibility = createInvincibilityRestrictions();

function restrictions(id: string, enabled: boolean): Change<Unit> {
    return compose(
        blockableDenial(id, enabled),
        controlRestrictions(id, enabled, isolateRestriction),
        isolateInvincibility.change(id, enabled),
    );
}

export const isolate: IsolateDefinition = {
    id: "control/isolate",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const host = self.ref.host;
        battle = update(battle, host, restrictions(`@effect/${self.id}/isolate`, true));
        battle = reconcile(battle, host);

        return interruptForEffect(battle, self);
    },
    onDisable(battle, self) {
        const host = self.ref.host;
        battle = update(battle, host, restrictions(`@effect/${self.id}/isolate`, false));

        return reconcile(battle, host);
    },
};

export function isIsolated(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, isolate);
}

export const isolateImmunity: ImmunityDefinition = immunity("immunity/isolate", [isolate.id]);
