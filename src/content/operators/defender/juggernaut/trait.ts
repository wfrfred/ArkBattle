import { install } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref } from "../../../../core/unit/index.js";

export function hooks(): Hooks {
    return Hooks.empty().set(entered, {
        id: "juggernaut/heal-free",
        priority: 0,
        invoke(battle, self) {
            return {
                state: install(battle, ref(self), healFree, {
                    source: null,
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
