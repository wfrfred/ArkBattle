import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { origin, spawn } from "../../common/summon.js";
import type { Parameters } from "./parameters.js";

export function createSkill({ cooldownTicks, token }: Parameters) {
    const skill = create<object, object, Route, "SUMMON">({
        id: "SummonToken",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 30,
                    triggers: [{ type: "SUMMON", offsetTicks: 17 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            const from = origin(host.get(battle)!);

            for (let i = 0; i < token.count; i++) {
                battle = spawn(battle, from, token.child, 0).state;
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(skill, "BLOCK_START");
}
