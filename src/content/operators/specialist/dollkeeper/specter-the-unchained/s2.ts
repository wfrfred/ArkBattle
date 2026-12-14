import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { undead } from "../../../../../core/effects/protection/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { enterDoll } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

export function createS2(
    parameters: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Specter> {
    const { id, sp, cost, durationTicks, attack, speed } = parameters;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        actions.setSpeedContribution({ id, group: null, value: [modifier({ addition: speed })] }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
    );

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return install(battle, host, undead, {
                    source: host,
                    scopes: [skills.ref(self)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd(battle, host, _self, _skill, end) {
                battle = update(battle, host, clear);

                return end.type === "FINISHED" ? enterDoll(battle, host) : battle;
            },
        },
    };
}
