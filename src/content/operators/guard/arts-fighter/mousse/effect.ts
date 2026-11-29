import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import type { State } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    compose,
    entered,
    ref,
    update,
    type Change,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

export function freeAttackSpeed(amount: number) {
    if (amount === 0) {
        return Hooks.empty();
    }

    const id = "mousse/unblocked";
    const bonus = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier.create({ addition: amount })],
    });

    function reconcile(state: State, unit: Unit | undefined) {
        if (!unit || !actions.hasAction(unit) || !blocker.hasBlocker(unit)) {
            return state;
        }

        return update(
            state,
            ref(unit),
            unit.blocker.relations.length === 0 ? bonus : actions.removeSpeedContribution(id),
        );
    }

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (state, self) => ({ state: reconcile(state, self), value: undefined }),
        })
        .set(blocker.acquired, {
            id,
            priority: 0,
            invoke: (state, { host }) => ({
                state: reconcile(state, host.get(state)),
                value: undefined,
            }),
        })
        .set(blocker.released, {
            id,
            priority: 0,
            invoke: (state, { host }) => ({
                state: reconcile(state, host.get(state)),
                value: undefined,
            }),
        });
}

export function skillBonus(skill: Parameters["skill"]): Definition<object, Mousse> {
    const id = skill.id;
    const attack = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier.create({ multiplier: skill.attack })],
    });
    const secondary: Change<Mousse> =
        skill.type === "FERAL"
            ? vitality.setContribution("defense", {
                  id,
                  group: null,
                  value: [modifier.create({ multiplier: skill.defense })],
              })
            : skills.setRestriction("recoveryRestrictions", {
                  id,
                  group: null,
                  value: { allows: (_state, { source }) => source !== "ACTION" },
              });
    const remove: Change<Mousse> =
        skill.type === "FERAL"
            ? vitality.removeContribution("defense", id)
            : skills.removeRestriction("recoveryRestrictions", id);

    return {
        id,
        initialize: () => ({}),
        group: null,
        onEnable: (state, self) => update(state, self.ref.host, compose(attack, secondary)),
        onDisable: (state, self) =>
            update(state, self.ref.host, compose(offense.removeAttackContribution(id), remove)),
    };
}

export function scratchDebuff(reduction: number): Definition<object, Unit & offense.Offense> {
    const id = "frncat_s_1[debuff]";

    return {
        id,
        initialize: () => ({}),
        group: {
            id,
            type: "DEFAULT",
            priority: -1,
            partition: (state, source) =>
                source === null ? null : (cardForUnit(state, source) ?? source),
        },
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.setAttackContribution({
                    id: `effect/${self.id}/attack`,
                    group: null,
                    value: [modifier.create({ multiplier: reduction })],
                }),
            ),
        onDisable: (state, self) =>
            update(
                state,
                self.ref.host,
                offense.removeAttackContribution(`effect/${self.id}/attack`),
            ),
    };
}
