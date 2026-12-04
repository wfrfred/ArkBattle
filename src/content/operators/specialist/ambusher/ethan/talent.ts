import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { entered, ref } from "../../../../../core/unit/index.js";
import { create as createAura } from "./aura.js";

export function moduleHooks(scale: number | null): Hooks {
    if (scale === null) {
        return Hooks.empty();
    }

    const aura = createAura(scale);

    return Hooks.empty().set(entered, {
        id: "ethan/module-aura",
        priority: 0,
        invoke(battle, self) {
            if (!hasClassification(self) || !hasOccupancy(self) || !hasRange(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
