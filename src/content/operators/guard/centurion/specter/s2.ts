import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { undead } from "../../../../../core/effects/protection/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const { id, sp, cost, durationTicks, attack, stunTicks } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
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
                install(update(battle, host, bonus), host, undead, {
                    source: host,
                    scopes: [skills.ref(activation)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
            onEnd(battle, host) {
                battle = update(battle, host, clear);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? install(battle, host, stun, {
                          source: host,
                          scopes: [],
                          resistable: true,
                          durable: false,
                          expiration: duration(stunTicks),
                          enabled: true,
                      }).state
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Specter>;
}
