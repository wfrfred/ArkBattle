import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Definition, StackDefinition } from "../../effect/definition.js";
import { reconcile, type Effect, type StackEffect } from "../../effect/index.js";
import type { Unit } from "../../unit/unit.js";
import * as action from "../../unit/capability/action/capability.js";
import * as skill from "../../unit/capability/skill/capability.js";
import type { ActivationRestriction } from "../../unit/capability/skill/restriction.js";
import { compose, optional } from "../../unit/change.js";
import * as units from "../../unit/query.js";
import { interruptActions } from "./restrictions.js";
import { hasActiveEffect } from "./rules.js";

export const SILENCEABLE = Symbol("silenceable");

export const INTERRUPT_ON_SILENCE = Symbol("interrupt-on-silence");

export const silenceRestriction: ActivationRestriction = {
    allows: (battle, { self }) => !isSilenced(battle, units.ref(self)),
};

const silenceActionRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !definition.tags.includes(SILENCEABLE) || !isSilenced(battle, units.ref(self)),
};

export function isSilenced(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        hasActiveEffect(battle, host, silence) && !hasActiveEffect(battle, host, silenceImmunity)
    );
}

export function silenceable<S extends object, H extends Unit, Self extends StackEffect<S, H>>(
    definition: StackDefinition<S, H, Self>,
): StackDefinition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
): Definition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
): Definition<S, H, Self> {
    return {
        ...definition,
        canEnable: (battle, self) =>
            !isSilenced(battle, self.ref.host) && (definition.canEnable?.(battle, self) ?? true),
    };
}

export const silenceImmunity: Definition<object, Unit> = {
    id: "control/silence-immunity",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) => reconcile(state, self.ref.host),
    onDisable: (state, self) => reconcile(state, self.ref.host),
};

export const silence: Definition<object, Unit> = {
    id: "control/silence",
    group: null,
    initialize: () => ({}),
    canEnable: (battle, self) => !hasActiveEffect(battle, self.ref.host, silenceImmunity),
    onEnable(state, self) {
        const host = self.ref.host;
        const id = `@effect/${self.id}/silence`;
        state = updateUnit(
            state,
            host,
            compose(
                optional(
                    action.hasAction,
                    action.setRestriction({ id, value: silenceActionRestriction, group: null }),
                ),
                optional(
                    skill.hasSkill,
                    skill.setRestriction("activationRestrictions", {
                        id,
                        value: silenceRestriction,
                        group: null,
                    }),
                ),
            ),
        );
        state = reconcile(state, host);

        return interruptActions(
            state,
            host,
            (battle, { self: current, definition }) =>
                current.lifecycle === "ACTIVE" &&
                isSilenced(battle, host) &&
                definition.tags.includes(INTERRUPT_ON_SILENCE),
        );
    },
    onDisable(state, self) {
        const host = self.ref.host;
        const id = `@effect/${self.id}/silence`;
        state = updateUnit(
            state,
            host,
            compose(
                optional(action.hasAction, action.removeRestriction(id)),
                optional(skill.hasSkill, skill.removeRestriction("activationRestrictions", id)),
            ),
        );

        return reconcile(state, host);
    },
};
