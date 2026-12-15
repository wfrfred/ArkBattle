import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type * as session from "../../../../common/actions/session.js";
import { hasTarget } from "../targeting.js";
import { callbacks, configure, normalBehavior, prepare, slot, type Volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Greythroat } from "./unit.js";

const s1Timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    minScale: 0.1,
    maxScale: 1,
    triggers: [
        { type: "RELEASE", offsetTicks: 2 },
        { type: "OUTPUT", offsetTicks: 8 },
    ],
};

export function createS1(s: Extract<Parameters["skill"], { type: "S1" }>) {
    const shared = callbacks<replacement.Round<Volley>>();
    const result = replacement.create<session.State, Volley, Greythroat>({
        ...slot,
        skill: s,
        normal: normalBehavior<replacement.Round<Volley>>(),
        enhanced: {
            ...shared,
            hasTarget,
            prepare: (battle, host) => prepare(battle, host.get(battle)!, s1Timing, s.scale),
        },
    });

    return { action: configure(result.action), skill: result.skill };
}
