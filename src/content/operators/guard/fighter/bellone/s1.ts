import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { normalStrike, normalTiming, strike, type Hit } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Bellone } from "./unit.js";

export function createS1(
    talent: Parameters["tactics"],
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const selected = replacement.create<object, Hit, Bellone>({
        ...normalMeleeSlot,
        skill,
        normal: normalStrike(talent),
        enhanced: {
            ...strike(talent, {
                sampleScale: (battle) => ({ state: battle, value: skill.scale }),
                timing: {
                    ...normalTiming,
                    triggers: [
                        { type: "RELEASE", offsetTicks: 7 },
                        { type: "RELEASE", offsetTicks: 13 },
                    ],
                },
            }),
            hasTarget: hasMeleeTarget,
        },
    });

    return { action: { definitions: [selected.action] }, skill: selected.skill };
}
