import { create as modifier } from "../../../../../core/common/modifier.js";
import { type Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Mudrock } from "./unit.js";

export function createS1({
    id,
    sp,
    cost,
    durationTicks,
    defense,
}: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, bonus),
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies SkillDefinition<object, object, Mudrock>;
}
