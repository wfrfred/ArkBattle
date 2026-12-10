import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Definition, StackDefinition } from "../../effect/definition.js";
import { reconcile, type Effect, type StackEffect } from "../../effect/index.js";
import type { Unit } from "../../unit/unit.js";
import * as action from "../../unit/capability/action/capability.js";
import type { Action, Definition as ActionDefinition } from "../../unit/capability/action/index.js";
import * as skill from "../../unit/capability/skill/capability.js";
import type { ActivationRestriction } from "../../unit/capability/skill/restriction.js";
import { compose, optional } from "../../unit/change.js";
import * as units from "../../unit/query.js";
import { interruptActions } from "./restrictions.js";
import {
    hasEffectiveEffect,
    immunity,
    anti,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";
import { suppressWhile } from "./suppression.js";

export type SilenceResponse = "BLOCK_START" | "INTERRUPT" | "BLOCK_START_AND_INTERRUPT";

export interface SilenceableAction {
    readonly silenceResponse: SilenceResponse;
}

export function silenceableAction<D extends ActionDefinition<any, any, never>>(
    definition: D,
    response: SilenceResponse,
): D & SilenceableAction {
    return { ...definition, silenceResponse: response };
}

export function isSilenceableAction<D extends Action["definition"]>(
    definition: D,
): definition is D & SilenceableAction {
    return (
        "silenceResponse" in definition &&
        (definition.silenceResponse === "BLOCK_START" ||
            definition.silenceResponse === "INTERRUPT" ||
            definition.silenceResponse === "BLOCK_START_AND_INTERRUPT")
    );
}

export const silenceRestriction: ActivationRestriction = {
    allows: (battle, { self }) => !isSilenced(battle, units.ref(self)),
};

const silenceActionRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !isSilenceableAction(definition) ||
        definition.silenceResponse === "INTERRUPT" ||
        !isSilenced(battle, units.ref(self)),
};

export function isSilenced(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, silence);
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
    return suppressWhile(definition, ["SILENCE"]);
}

export type SilenceDefinition = Definition<object, Unit>;

export const silence: SilenceDefinition = {
    id: "control/silence",
    group: null,
    initialize: () => ({}),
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
                isSilenceableAction(definition) &&
                definition.silenceResponse !== "BLOCK_START",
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

export const silenceImmunity: ImmunityDefinition = immunity("immunity/silence", [silence.id]);

export const silenceAnti: AntiDefinition = anti("anti/silence", [silence.id]);
