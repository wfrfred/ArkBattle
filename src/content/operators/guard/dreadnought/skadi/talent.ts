import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../../core/unit/capability/deployable/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

function predator({ attack, maxHp }: NonNullable<Parameters["abyssal"]>): Definition<object, null> {
    const id = "skadi/abyssal-predator";
    const ally = side("ALLY");
    const abyssal = groupTag("abyssal");

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const registration = `@effect/${self.id}/predator`;
            const bonus = compose(
                offense.setAttackContribution({
                    id: registration,
                    group: { id, priority: attack },
                    value: [modifier({ multiplier: attack })],
                }),
                vitality.setMaxHpContribution({
                    id: registration,
                    group: { id, priority: maxHp },
                    value: [modifier({ multiplier: maxHp })],
                }),
            );

            function apply(state: BattleState, candidate: Unit) {
                const target = ref(candidate).get(state);

                return target?.lifecycle === "ACTIVE" &&
                    ally(target) &&
                    abyssal(target) &&
                    hasDeployable(target) &&
                    target.deployable.card !== null &&
                    offense.hasOffense(target) &&
                    vitality.hasVitality(target)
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
            const registration = `@effect/${self.id}/predator`;
            battle = observers.removeHook(battle, observers.entered, `@effect/${self.id}/entered`);
            const clear = compose(
                offense.removeAttackContribution(registration),
                vitality.removeMaxHpContribution(registration),
            );

            for (const target of all(battle)
                .filter(offense.hasOffense)
                .filter(vitality.hasVitality)) {
                battle = update(battle, ref(target), clear);
            }

            return battle;
        },
    };
}

export function createRosterEffects({ abyssal }: Parameters): readonly InitialEffect[] {
    return abyssal === null
        ? []
        : [
              initialEffect({
                  definition: predator(abyssal),
                  resistable: false,
                  durable: false,
                  enabled: true,
                  expiration: { type: "INFINITE" },
              }),
          ];
}
