import * as modifier from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { ref, type Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

function attackBonus({ id, sp, cost, durationTicks, attackBonus }: Parameters["skill"]) {
    const apply = setAttackContribution({
        id,
        group: null,
        value: [modifier.create({ multiplier: attackBonus })],
    });

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (state, host) => update(state, host, apply),
            onEnd: (state, host) => update(state, host, removeAttackContribution(id)),
        },
    } satisfies Definition<object, object, Offense>;
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return attackBonus(skill);
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const bonus = attackBonus(skill);

    return {
        ...bonus,
        activation: {
            ...bonus.activation,
            onStart: (state, host, activation) =>
                install(bonus.activation.onStart(state, host), host, healFree, {
                    source: host,
                    scopes: [ref(activation)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        },
    } satisfies Definition<object, object, Offense>;
}
