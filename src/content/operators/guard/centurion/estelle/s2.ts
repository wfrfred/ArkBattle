import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const { id, sp, cost, durationTicks, attackBonus } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attackBonus })],
    });
    const clear = offense.removeAttackContribution(id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host, activation) =>
                install(update(battle, host, bonus), host, healFree, {
                    source: host,
                    scopes: [skills.ref(activation)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies skills.Definition<object, object, offense.Offense>;
}
