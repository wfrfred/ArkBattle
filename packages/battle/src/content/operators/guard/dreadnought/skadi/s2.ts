import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Skadi } from "./unit.js";

export function createS2(
    { id, sp, cost, attack, durationTicks }: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const mode = createNormal("skadi/s2-attack");
    const start = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const end = offense.removeAttackContribution(id);
    const skill: Definition<object, object, Skadi> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => mode.restart(update(battle, host, start), host),
            onEnd: (battle, host) => normal.restart(update(battle, host, end), host),
        },
    };

    return { mode, skill };
}
