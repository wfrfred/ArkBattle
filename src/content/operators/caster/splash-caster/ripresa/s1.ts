import type { Round } from "../attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { primaryCandidates } from "../targeting.js";
import { directAttack, normalDefinition } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Ripresa } from "./unit.js";

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 87,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: null,
};

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const normal = normalDefinition(parameters);

    return replacement.create<object, Round, Ripresa>({
        ...normal,
        normal,
        skill,
        enhanced: {
            ...directAttack(parameters.talent, timing, 1.7, skill.scale),
            hasTarget: (battle, unit) => primaryCandidates(battle, unit).some(() => true),
        },
    });
}
