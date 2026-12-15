import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../core/unit/capability/range/index.js";
import { install } from "../../../../core/effect/index.js";
import { dodge } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import type { ContactAuraDefinition } from "../../../common/aura.js";
import type { Host } from "./targeting.js";

export function evasion(chance: number): Hooks {
    const effect = dodge(chance, ["PHYSICAL", "ARTS"]);

    return Hooks.empty().set(entered, {
        id: "ambusher/evasion",
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, effect, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}

export function auraHooks(aura: ContactAuraDefinition<Host>): Hooks {
    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasOccupancy(self) || !hasRange(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
