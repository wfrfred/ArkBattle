import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Lee } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const { id, cost, sp } = skill;
    const evade = dodge(skill.dodge, ["ARTS"]);
    const attack = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                install(update(battle, host, attack), host, evade, {
                    source: host,
                    scopes: [skills.ref(self)],
                    enabled: true,
                    expiration: { type: "INFINITE" },
                    resistable: false,
                    durable: false,
                }).state,
            onEnd: (battle, host) => update(battle, host, offense.removeAttackContribution(id)),
        },
    } satisfies skills.Definition<object, object, Lee>;
}
