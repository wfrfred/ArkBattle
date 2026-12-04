import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../../core/unit/index.js";
import { shieldEffect, type ShieldParameters } from "./effect.js";

export function hooks(parameters: ShieldParameters): Hooks {
    const shield = shieldEffect(parameters);

    return Hooks.empty().set(entered, {
        id: "mudrock/install-initial-effects",
        priority: 0,
        invoke(battle, self) {
            return {
                state: hasVitality(self)
                    ? install(battle, ref(self), shield, {
                          source: null,
                          scopes: [],
                          resistable: false,
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }).state
                    : battle,
                value: undefined,
            };
        },
    });
}
