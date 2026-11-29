import * as modifier from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection.js";
import {
    removeAttackContribution,
    setAttackContribution,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { ref, type Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function createSkill({
    id,
    sp,
    trigger,
    cost,
    durationTicks,
    attackBonus,
    healFree: preventsHealing,
}: Parameters["skill"]) {
    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(state, host, activation) {
                state = update(
                    state,
                    host,
                    setAttackContribution({
                        id,
                        group: null,
                        value: [modifier.create({ multiplier: attackBonus })],
                    }),
                );

                return preventsHealing
                    ? install(state, host, healFree, {
                          source: host,
                          scopes: [ref(activation)],
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }).state
                    : state;
            },
            onEnd: (state, host) => update(state, host, removeAttackContribution(id)),
        },
    } satisfies Definition<object, object, Offense>;
}
