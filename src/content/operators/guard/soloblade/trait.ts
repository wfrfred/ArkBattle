import { output } from "../../../../core/battle/resource/hp/damage/index.js";
import {
    applyHealing,
    calculateHealing,
} from "../../../../core/battle/resource/hp/healing/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { install } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as units from "../../../../core/unit/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { hasVitality, isAlive } from "../../../../core/unit/capability/vitality/index.js";

const enemySide = side("ENEMY");

export function attackHealing(amount: number): Hooks {
    return Hooks.empty()
        .set(units.entered, {
            id: "soloblade/heal-free",
            priority: 0,
            invoke(battle, self) {
                const host = units.ref(self);

                return {
                    state: install(battle, host, healFree, {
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
        })
        .set(output, {
            id: "soloblade/trait-heal",
            priority: 0,
            accepts(battle, { request }) {
                const target = request.target.get(battle);

                return request.nature !== "LOSS" && target !== undefined && enemySide(target);
            },
            invoke(battle, { request }, value) {
                const host = request.source?.get(battle);
                if (host?.lifecycle !== "ACTIVE" || !hasVitality(host) || !isAlive(host)) {
                    return { state: battle, value };
                }

                const healRequest = {
                    source: units.ref(host),
                    target: units.ref(host),
                    parameters: { power: amount, multiplier: 1 },
                };

                return {
                    state: applyHealing(
                        healRequest,
                        calculateHealing(battle, healRequest, null),
                        null,
                    ).state,
                    value,
                };
            },
        });
}
