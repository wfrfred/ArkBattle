import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import { enter } from "./talent.js";
import type { Silence } from "./unit.js";

export function createS1(
    p: Parameters,
    s: Extract<Parameters["skill"], { type: "S1" }>,
): Definition<object, object, Silence> {
    return {
        id: s.id,
        sp: s.sp,
        onEnter: enter(p),
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    offense.setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier({ multiplier: s.attack })],
                    }),
                );

                return resetAttack(battle, host, "normal-heal");
            },
            onEnd(battle, host) {
                battle = update(battle, host, offense.removeAttackContribution(s.id));

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };
}
