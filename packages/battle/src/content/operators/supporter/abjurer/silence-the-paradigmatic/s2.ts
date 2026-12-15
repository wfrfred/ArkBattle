import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import { issue, recall } from "./summons/nightlight.js";
import { enter } from "./talent.js";
import type { Silence } from "./unit.js";

export function createS2(
    p: Parameters,
    s: Extract<Parameters["skill"], { type: "S2" }>,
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
            onStart(battle, host, active) {
                battle = update(
                    battle,
                    host,
                    actions.setSpeedContribution({
                        id: s.id,
                        group: null,
                        value: [modifier({ addition: s.speed })],
                    }),
                );
                battle = resetAttack(battle, host, "normal-heal");

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? issue(battle, host, s.nightlight)
                    : battle;
            },
            onEnd(battle, host) {
                battle = update(battle, host, actions.removeSpeedContribution(s.id));
                battle = recall(battle, host);

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };
}
