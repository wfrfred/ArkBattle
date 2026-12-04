import * as modifier from "../../../../../core/common/modifier.js";
import {
    hasOffense,
    removeAttackContribution,
    setAttackContribution,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { entered, ref, update, type Unit } from "../../../../../core/unit/index.js";

export function createAttackBonus(id: string, amount: number): Definition<object, Unit & Offense> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                setAttackContribution({
                    id: `effect/${self.id}/attack`,
                    group: null,
                    value: [modifier.create({ multiplier: amount })],
                }),
            ),
        onDisable: (state, self) =>
            update(state, self.ref.host, removeAttackContribution(`effect/${self.id}/attack`)),
    };
}

export function talent(amount: number | null) {
    if (amount === null) {
        return Hooks.empty();
    }

    const effect = createAttackBonus("melantha/attack-talent", amount);

    return Hooks.empty().set(entered, {
        id: "melantha/install-talent",
        priority: 0,
        invoke: (battle, self) => ({
            state: hasOffense(self)
                ? install(battle, ref(self), effect, {
                      source: null,
                      scopes: [],
                      resistable: false,
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : battle,
            value: undefined,
        }),
    });
}
