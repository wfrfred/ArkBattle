import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../../core/unit/capability/deployable/index.js";
import { all, update, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

function abyssalSpeed(speed: number): Definition<object, null> {
    const id = "andreana/abyssal-intuition";
    const allied = side("ALLY");
    const abyssal = groupTag("abyssal");

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const registration = `${id}/${self.id}`;
            const bonus = actions.setSpeedContribution({
                id: registration,
                group: { id, priority: speed },
                value: [modifier({ addition: speed })],
            });

            function apply(state: BattleState, candidate: Unit) {
                const target = ref(candidate).get(state);

                return target?.lifecycle === "ACTIVE" &&
                    actions.hasAction(target) &&
                    allied(target) &&
                    abyssal(target) &&
                    hasDeployable(target) &&
                    target.deployable.card !== null
                    ? update(state, ref(target), bonus)
                    : state;
            }

            battle = observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/entered`,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const target of all(battle)) {
                battle = apply(battle, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            const registration = `${id}/${self.id}`;
            battle = observers.removeHook(battle, observers.entered, `@effect/${self.id}/entered`);

            for (const target of all(battle).filter(actions.hasAction)) {
                battle = update(battle, ref(target), actions.removeSpeedContribution(registration));
            }

            return battle;
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialEffect[] {
    return parameters.speed === 0
        ? []
        : [
              initialEffect({
                  definition: abyssalSpeed(parameters.speed),
                  resistable: false,
                  durable: false,
                  expiration: { type: "INFINITE" },
                  enabled: true,
              }),
          ];
}
