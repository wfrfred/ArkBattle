import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee } from "../../../../common/targeting.js";
import { slot, normalPunch, punch } from "./attack.js";
import type { Round } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Mountain } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const selected = replacement.create<object, Round, Mountain>({
        ...slot,
        skill,
        normal: normalPunch(parameters),
        enhanced: {
            ...punch(parameters, {
                duration: () => 23,
                triggers: [{ type: "RELEASE", offsetTicks: 4 }],
                count: () => skill.targets,
                scale: skill.scale,
            }),
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
        },
    });

    return { action: { definitions: [selected.action] }, skill: selected.skill };
}
