import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Restriction } from "../../restriction.js";
import { containsDefinition, reconcile, type Definition } from "../../effect/index.js";
import type { Unit } from "../../unit/unit.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";
import {
    hasEffectiveEffect,
    immunity,
    anti,
    purify,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export type StunDefinition = Definition<object, Unit>;

export type StunPurificationDefinition = Definition<object, Unit>;

export const UNABLE_TO_ACT_ID = "control/unable-to-act";

export const stunRestriction: Restriction<unknown> = { allows: () => false };

export const stun: StunDefinition = {
    id: "control/stun",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const id = `@effect/${self.id}/stun`;
        state = updateUnit(state, self.ref.host, controlRestrictions(id, true, stunRestriction));
        state = reconcile(state, self.ref.host);

        return interruptForEffect(state, self);
    },
    onDisable(state, self) {
        const id = `@effect/${self.id}/stun`;
        state = updateUnit(state, self.ref.host, controlRestrictions(id, false, stunRestriction));

        return reconcile(state, self.ref.host);
    },
};

export function isStunned(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, stun);
}

export const stunImmunity: ImmunityDefinition = immunity("immunity/stun", [stun.id]);

export const stunAnti: AntiDefinition = anti("anti/stun", [stun.id]);

export const stunPurification: StunPurificationDefinition = {
    id: "purification/stun",
    group: null,
    initialize: () => ({}),
    onInstall: (battle, self) =>
        purify(
            battle,
            self.ref.host,
            (effect) => containsDefinition(effect.definition, stun.id),
            () => true,
        ),
};

export const unableToActImmunity: ImmunityDefinition = immunity("immunity/unable-to-act", [
    UNABLE_TO_ACT_ID,
]);

export const unableToActAnti: AntiDefinition = anti("anti/unable-to-act", [UNABLE_TO_ACT_ID]);
