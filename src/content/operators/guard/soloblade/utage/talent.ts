import { output } from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    applyHealing,
    calculateHealing,
} from "../../../../../core/battle/resource/hp/healing/index.js";
import { attackSpeed, berserk } from "../../../../../core/effects/berserk.js";
import { healFree, shelter } from "../../../../../core/effects/protection.js";
import { install, type Initial } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { hasAction } from "../../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { belowHp, coldBlood } from "./effect.js";
import type { Parameters } from "./parameters.js";

export function createHooks(parameters: Parameters) {
    const speed = berserk(attackSpeed, { ...parameters.berserk, sample: "HOST" });
    const initial = (host: units.Unit): Initial => ({
        source: units.ref(host),
        scopes: [],
        resistable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    });
    let hooks = Hooks.empty()
        .set(units.entered, {
            id: "utage/trait",
            priority: 0,
            invoke(battle, self) {
                battle = install(battle, units.ref(self), healFree, initial(self)).state;

                return {
                    state: hasAction(self)
                        ? install(battle, units.ref(self), speed, initial(self)).state
                        : battle,
                    value: undefined,
                };
            },
        })
        .set(output, {
            id: "utage/trait-heal",
            priority: 0,
            accepts(battle, { request }) {
                const target = request.target.get(battle);

                return (
                    request.nature !== "LOSS" &&
                    target !== undefined &&
                    hasClassification(target) &&
                    target.definition.classification.side === "ENEMY"
                );
            },
            invoke(battle, { request }, value) {
                const host = request.source?.get(battle);
                if (host?.lifecycle !== "ACTIVE" || !hasVitality(host) || !isAlive(host)) {
                    return { state: battle, value };
                }

                const healRequest = {
                    source: units.ref(host),
                    target: units.ref(host),
                    parameters: { power: parameters.heal, multiplier: 1 },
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
    if (parameters.shelter !== null) {
        const protection = belowHp(parameters.shelter.threshold, shelter(parameters.shelter.ratio));
        hooks = hooks.set(units.entered, {
            id: "utage/shelter",
            priority: 0,
            invoke: (battle, self) => ({
                state: hasVitality(self)
                    ? install(battle, units.ref(self), protection, initial(self)).state
                    : battle,
                value: undefined,
            }),
        });
    }
    if (parameters.coldBlood !== null) {
        const bonus = belowHp(parameters.coldBlood.threshold, coldBlood(parameters.coldBlood));
        hooks = hooks.set(units.entered, {
            id: "utage/cold-blood",
            priority: 0,
            invoke: (battle, self) => ({
                state:
                    hasVitality(self) && hasOffense(self)
                        ? install(battle, units.ref(self), bonus, initial(self)).state
                        : battle,
                value: undefined,
            }),
        });
    }

    return hooks;
}
