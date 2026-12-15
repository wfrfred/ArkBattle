import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Eunectes } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): skills.Definition<object, object, Eunectes> {
    const { id, cost, sp } = skill;
    const bonus = (amount: number) => ({
        id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });
    const start = compose(
        offense.setAttackContribution(bonus(skill.attack)),
        vitality.setContribution("defense", bonus(skill.defense)),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
    );

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}
