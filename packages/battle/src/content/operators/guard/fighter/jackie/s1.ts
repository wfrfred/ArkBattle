import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { punch } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Jackie>({
        ...normalMeleeSlot,
        skill,
        normal: punch(1, 22),
        enhanced: {
            ...punch(skill.attackScale, 22),
            hasTarget: hasMeleeTarget,
        },
    });
}
