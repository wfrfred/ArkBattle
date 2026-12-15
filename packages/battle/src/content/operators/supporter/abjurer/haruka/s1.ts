import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

export function createS1(
    s: Extract<Parameters["skill"], { type: "S1" }>,
    startup: string,
): Definition<object, object, Haruka> {
    return {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup,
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
                    actions.setSpeedContribution({
                        id: s.id,
                        group: null,
                        value: [modifier({ addition: s.speed })],
                    }),
                );

                return resetAttack(battle, host, "normal-heal");
            },
            onEnd(battle, host) {
                battle = update(battle, host, actions.removeSpeedContribution(s.id));

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };
}
