import type { State } from "../../../../core/battle/index.js";
import * as modifier from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";

export function freeAttackSpeed(amount: number) {
    if (amount === 0) {
        return Hooks.empty();
    }

    const id = "arts-fighter/module-unblocked";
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
