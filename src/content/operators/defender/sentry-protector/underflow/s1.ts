import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Underflow } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): Definition<object, object, Underflow> {
    const entry = (amount: number) => ({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });

    const begin = compose(
        offense.setAttackContribution(entry(skill.attack)),
        vitality.setContribution("defense", entry(skill.defense)),
    );
    const end = compose(
        offense.removeAttackContribution(skill.id),
        vitality.removeContribution("defense", skill.id),
    );

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => update(battle, host, begin),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}
