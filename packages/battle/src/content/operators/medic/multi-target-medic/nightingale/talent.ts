import { create as modifier } from "../../../../../core/common/modifier.js";
import { composeEffect, install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { entered, ref } from "../../../../../core/unit/index.js";
import { receivedHealing } from "../healing.js";
import { aura, resistance } from "./aura.js";
import type { Parameters } from "./parameters.js";

export function protection({ resistance: amount, healingScale }: Parameters["protection"]) {
    const id = "nightingale/protection";
    const bonus = resistance(id, modifier({ addition: amount }), null);
    const child =
        healingScale === 1
            ? bonus
            : composeEffect(bonus, [receivedHealing("nightingale/healing", healingScale)]);
    const field = aura("nightingale/protection-field", child);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (hasSide(self) && hasOccupancy(self) && hasRange(self)) {
                const host = ref(self);
                battle = install(battle, host, field, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
