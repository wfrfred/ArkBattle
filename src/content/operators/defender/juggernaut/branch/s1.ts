import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { resistance } from "../../../../../core/effects/abnormal/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import type { Branch } from "./unit.js";
import type { Parameters } from "./parameters.js";

export function createS1({
    id,
    sp,
    cost,
    durationTicks,
    defense,
    resistanceRatio,
}: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);
    const protection = resistance(resistanceRatio);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);

                return install(battle, host, protection, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies Definition<object, object, Branch>;
}
