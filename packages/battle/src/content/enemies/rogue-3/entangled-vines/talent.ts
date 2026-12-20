import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { duration, forHost, install, setExpiration } from "../../../../core/effect/index.js";
import { resistance } from "../../../../core/effects/abnormal/index.js";
import { fragile } from "../../../../core/effects/damage.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function talents({ weakTicks, ratio }: Parameters) {
    const resist = resistance(0.5);
    const weak = fragile("GENERAL", ratio);

    return Hooks.empty()
        .set(entered, {
            id: "entangled-vines/resistance",
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);

                return {
                    state: install(battle, host, resist, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    }).state,
                    value: undefined,
                };
            },
        })
        .set(receiving, {
            id: "entangled-vines/weak",
            priority: 0,
            accepts: (_battle, context) =>
                context.type === "DAMAGE" && context.request.nature === "ENVIRONMENT",
            invoke(battle, { request }, pending) {
                const host = request.target;
                const existing = forHost(battle, host).find(
                    (effect) =>
                        effect.definition === weak &&
                        effect.source === host &&
                        effect.lifecycle !== "ENDING",
                );
                if (existing !== undefined) {
                    return {
                        state: setExpiration(battle, ref(existing), duration(weakTicks)),
                        value: pending,
                    };
                }

                return {
                    state: install(battle, host, weak, {
                        source: host,
                        scopes: [],
                        expiration: duration(weakTicks),
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state,
                    value: pending,
                };
            },
        });
}
