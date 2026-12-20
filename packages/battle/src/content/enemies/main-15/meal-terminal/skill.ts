import { Vec2 } from "../../../../core/common/vector.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { origin, spawn } from "../../common/summon.js";
import type { Parameters } from "./parameters.js";

export function createSkill({ cooldownTicks, assistant }: Parameters) {
    const skill = create<object, object, Route, "SUMMON">({
        id: "Spawn",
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
                    durationTicks: 75,
                    triggers: [{ type: "SUMMON", offsetTicks: 27 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            const parent = host.get(battle)!;
            const from = origin(parent);
            const checkpoints = from.plan.checkpoints
                .slice(from.index)
                .filter(
                    (cp) => cp.type === "MOVE" || cp.type === "DISAPPEAR" || cp.type === "APPEAR",
                );
            const current = parent.route.main.current;
            if (current?.type === "MOVE") {
                checkpoints[0] = current;
            }

            return spawn(
                battle,
                {
                    ...from,
                    index: 0,
                    plan: { ...from.plan, checkpoints },
                    position: Vec2.add(from.position, [0, -0.05]),
                },
                assistant,
                0,
            ).state;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(skill, "BLOCK_START");
}
