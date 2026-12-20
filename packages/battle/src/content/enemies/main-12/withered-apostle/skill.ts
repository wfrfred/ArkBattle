import { Vec2 } from "../../../../core/common/vector.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    resetCooldown,
    resolveAttackPeriod,
} from "../../../../core/unit/capability/action/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { origin, spawnAfter } from "../../common/summon.js";
import type { Parameters } from "./parameters.js";

export function createSkill({ cooldownTicks, seed }: Parameters) {
    return create<object, object, Route, "SUMMON">({
        id: "BornBugs",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: (_battle, unit) => resolveAttackPeriod(unit),
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    minScale: 0.1,
                    maxScale: null,
                    durationTicks: 25,
                    triggers: [{ type: "SUMMON", offsetTicks: 0 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            const from = origin(host.get(battle)!);

            for (const x of [1, 0, -1]) {
                const position = Vec2.add(from.position, [x, 0]);
                battle = spawnAfter(battle, { ...from, position }, seed, 0, secondsToTicks(0.7));
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
