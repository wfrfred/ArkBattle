import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { install } from "../../../../../core/effect/index.js";
import { entered, ref } from "../../../../../core/unit/index.js";

import { createAttackBonus } from "./attack-bonus.js";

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
                      durable: false,
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : battle,
            value: undefined,
        }),
    });
}
