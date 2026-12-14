import { faceTarget } from "../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../common/actions/melee.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { erodingStrike, select, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Clementia } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const single = select(1);
    const clock = timing(11);
    const prepare: replacement.ReplacementBehavior<object, object, Clementia>["prepare"] = (
        battle,
        host,
    ) => ({
        state: battle,
        value: {
            targets: single(battle, host).value,
            timing: clock,
            hitType: "PHYSICAL",
            data: {},
        },
    });

    return replacement.create<object, object, Clementia>({
        ...normalMeleeSlot,
        skill,
        normal: { prepare, onStart: faceTarget, output: meleeOutput("PHYSICAL") },
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare,
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output: erodingStrike(skill.scale, skill.erosion),
        },
    });
}
