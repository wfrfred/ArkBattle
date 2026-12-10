import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { faceTarget, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";

import { hatred, hasMelee } from "../../../../common/targeting.js";
import { selectTargets } from "../action.js";
import { normal, normalTiming, slot, strikeIfAlive } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";

const s1Timing: ScaledAttackTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 14 },
        { type: "RELEASE", offsetTicks: 15 },
        { type: "RELEASE", offsetTicks: 16 },
    ],
};

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Varkis>({
        ...slot,
        skill,
        normal,
        enhanced: {
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
            prepare(battle, host) {
                return {
                    state: battle,
                    value: {
                        hitType: "PHYSICAL",
                        targets: selectTargets(battle, host.get(battle)!, hatred(battle)),
                        timing: s1Timing,
                        data: {},
                    },
                };
            },
            onStart: faceTarget,
            output: (battle, host, self) => strikeIfAlive(battle, host, self, skill.attackScale),
        },
    });
}
