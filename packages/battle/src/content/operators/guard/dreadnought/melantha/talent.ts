import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import type { UnitInitHook } from "../../../../../core/battle/deployment/deck/card/index.js";
import { install } from "../../../../../core/effect/index.js";
import { ref } from "../../../../../core/unit/index.js";

import { createAttackBonus } from "./attack-bonus.js";

export function talent(amount: number | null): UnitInitHook | null {
    if (amount === null) {
        return null;
    }

    const effect = createAttackBonus("melantha/attack-talent", amount);

    return {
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
    };
}
