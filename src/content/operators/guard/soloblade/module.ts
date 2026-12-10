import { shelter } from "../../../../core/effects/protection/index.js";
import { install } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { belowHp } from "./effect.js";

export function lowHpShelter(
    parameters: { readonly threshold: number; readonly ratio: number } | null,
): Hooks {
    if (parameters === null) {
        return Hooks.empty();
    }

    const protection = belowHp(parameters.threshold, shelter(parameters.ratio));

    return Hooks.empty().set(entered, {
        id: "soloblade/module-shelter",
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, protection, {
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
