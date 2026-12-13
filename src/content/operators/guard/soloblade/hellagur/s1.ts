import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { doubleStrike, normal, type Round } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hellagur } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, Round, Hellagur>({
        ...normalMeleeSlot,
        skill,
        normal,
        enhanced: {
            hasTarget: hasMeleeTarget,
            ...doubleStrike(40, [17, 21], skill.scale),
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
        },
    });
}
