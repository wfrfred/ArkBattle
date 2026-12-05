import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Restriction } from "../../restriction.js";
import { allowsEnable, ref as effectRef, type Effect } from "../../effect/index.js";
import { available } from "../../lifetime/index.js";
import * as action from "../../unit/capability/action/capability.js";
import { cancelForUnit } from "../../unit/capability/action/operations.js";
import * as blocker from "../../unit/capability/blocking/blocker/blocker.js";
import * as facing from "../../unit/capability/facing/capability.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import * as skill from "../../unit/capability/skill/capability.js";
import { compose, optional, type Change } from "../../unit/change.js";
import { ref } from "../../unit/query.js";
import type { Unit } from "../../unit/unit.js";

export function interruptActions(
    state: BattleState,
    host: Ref<Unit>,
    filter?: (battle: BattleState, context: action.RestrictionContext) => boolean,
): BattleState {
    const unit = host.get(state);

    return unit !== undefined && action.hasAction(unit)
        ? cancelForUnit(state, ref(unit), "INTERRUPTED", filter)
        : state;
}

export function interruptForEffect(state: BattleState, self: Effect<object, Unit>): BattleState {
    const reference = effectRef(self);

    return interruptActions(state, self.ref.host, (battle, { self: current }) => {
        const effect = reference.get(battle);

        return (
            current.lifecycle === "ACTIVE" &&
            effect?.lifecycle === "ACTIVE" &&
            available(battle, reference) &&
            (effect.componentOf === null ||
                effect.componentOf.get(battle)?.lifecycle === "ACTIVE") &&
            allowsEnable(battle, { self: effect })
        );
    });
}

export function controlRestrictions(
    id: string,
    enabled: boolean,
    restriction: Restriction<unknown>,
): Change<Unit> {
    const entry = { id, value: restriction, group: null };

    return [
        optional(
            action.hasAction,
            enabled ? action.setRestriction(entry) : action.removeRestriction(id),
        ),
        optional(
            facing.hasFacing,
            enabled ? facing.setRestriction(entry) : facing.removeRestriction(id),
        ),
        optional(
            locomotion.hasLocomotion,
            enabled ? locomotion.setRestriction(entry) : locomotion.removeRestriction(id),
        ),
        optional(
            skill.hasSkill,
            enabled
                ? skill.setRestriction("activationRestrictions", entry)
                : skill.removeRestriction("activationRestrictions", id),
        ),
        optional(
            blocker.hasBlocker,
            enabled ? blocker.setRestriction(entry) : blocker.removeRestriction(id),
        ),
    ].reduce(compose);
}

export const ATTACK_BEHAVIOR = Symbol("attack-behavior");
