import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee } from "../../../../common/targeting.js";
import { slot, normalStrike, strike, type Hit } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Bellone } from "./unit.js";

export function createS1(
    talent: Parameters["tactics"],
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const selected = replacement.create<object, Hit, Bellone>({
        ...slot,
        skill,
        normal: normalStrike(talent),
        enhanced: {
            ...strike(talent, {
                sample: (state) => ({ state, value: skill.scale }),
                triggers: [
                    { type: "RELEASE", offsetTicks: 7 },
                    { type: "RELEASE", offsetTicks: 13 },
                ],
            }),
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
        },
    });

    return { action: { definitions: [selected.action] }, skill: selected.skill };
}
