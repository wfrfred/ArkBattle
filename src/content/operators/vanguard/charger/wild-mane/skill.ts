import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { WildMane } from "./unit.js";

export function create(skill: Parameters["skill"]): skills.Definition<object, object, WildMane> {
    const { id, sp, durationTicks } = skill;
    const cost = skill.type === "S1" ? 0 : skill.cost;
    const base = {
        id,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };

    if (skill.type === "S1") {
        const boost = actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        });
        const clear = actions.removeSpeedContribution(id);

        return {
            ...base,
            sp,
            activation: {
                ...activation,
                trigger: "PASSIVE",
                onStart: (state, host) => update(state, host, boost),
                onEnd: (state, host) => update(state, host, clear),
            },
        };
    }

    const { charge } = skill;
    const boost = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: charge.attack })],
        }),
        range.setTiles(charge.range),
    );
    const clear = offense.removeAttackContribution(id);

    return {
        ...base,
        sp,
        activation: {
            ...activation,
            trigger: "MANUAL",
            onStart(state, host) {
                state = update(state, host, boost);

                return resetAttack(state, host, "charge-attack");
            },
            onEnd(state, host) {
                const current = host.get(state)!;
                state = update(
                    state,
                    host,
                    compose(clear, range.setTiles(current.definition.range.tiles)),
                );

                return resetAttack(state, host, "normal-attack");
            },
        },
    };
}
