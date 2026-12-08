import type { State } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Earthspirit } from "./unit.js";

export function createS1(s: Extract<Parameters["skill"], { type: "S1" }>) {
    const base = { id: s.id, sp: s.sp, initialize: (state: State) => ({ state, value: {} }) };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart: (battle, host) =>
                update(
                    battle,
                    host,
                    setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier.create({ multiplier: s.attackBonus })],
                    }),
                ),
            onEnd: (battle, host) => update(battle, host, removeAttackContribution(s.id)),
        },
    } satisfies skills.Definition<object, object, Earthspirit>;
}
