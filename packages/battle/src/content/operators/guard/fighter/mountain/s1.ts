import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { normalPunch, punch } from "./attack.js";
import type { Round } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Mountain } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const selected = replacement.create<object, Round, Mountain>({
        ...normalMeleeSlot,
        skill,
        normal: normalPunch(parameters),
        enhanced: {
            ...punch(parameters, {
                duration: () => 23,
                triggers: [{ type: "RELEASE", offsetTicks: 4 }],
                count: () => skill.targets,
                scale: skill.scale,
                chanceOverride: null,
            }),
            hasTarget: hasMeleeTarget,
        },
    });

    return { action: { definitions: [selected.action] }, skill: selected.skill };
}
