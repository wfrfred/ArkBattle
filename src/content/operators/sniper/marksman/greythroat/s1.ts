import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";

import type { Parameters } from "./parameters.js";
import type { Greythroat } from "./unit.js";

import {
    callbacks,
    configure,
    createNormal,
    hasTarget,
    normalTiming,
    prepare,
    slot,
    type Session,
    type Volley,
} from "./attack.js";

const s1Timing: ScaledAttackTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 2 },
        { type: "OUTPUT", offsetTicks: 8 },
    ],
};

export function createS1(s: Extract<Parameters["skill"], { type: "S1" }>) {
    const shared = callbacks<replacement.Round<Volley>>();
    const result = replacement.create<Session, Volley, Greythroat>({
        ...slot,
        skill: s,
        normal: createNormal<replacement.Round<Volley>>(),
        enhanced: {
            ...shared,
            hasTarget,
            prepare: (battle, host, self) =>
                prepare(battle, host.get(battle)!, self.state, s1Timing, s.scale),
        },
    });

    return { action: configure(result.action), skill: result.skill };
}
