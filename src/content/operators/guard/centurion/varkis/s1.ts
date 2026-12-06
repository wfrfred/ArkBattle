import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { hasNormalMeleeTarget } from "../../../common/targeting.js";
import { selectTargets } from "../action.js";
import { normal, normalTiming, slot, strikeTargets } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";

const s1Timing: AttackSpeedTiming = {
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
            hasTarget: (battle, unit) => hasNormalMeleeTarget(battle, unit, unit.range.tiles),
            prepare(battle, host) {
                return {
                    state: battle,
                    value: {
                        targets: selectTargets(battle, host.get(battle)!, hatred(battle)),
                        timing: s1Timing,
                        data: {},
                    },
                };
            },
            onStart: faceTarget,
            output: (battle, host, self) => strikeTargets(battle, host, self, skill.attackScale),
        },
    });
}
