import * as replacement from "../../../../common/actions/replacement.js";
import { behavior } from "../action.js";
import { normalTargets } from "../targeting.js";
import { normal, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { attachment } from "./talent.js";
import type { Papyrus } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    return replacement.create<object, object, Papyrus>({
        ...slot,
        skill,
        normal: normal<replacement.Round>(parameters),
        enhanced: {
            ...behavior<replacement.Round, Papyrus>(
                {
                    projectileId: "papyrus/enhanced-healing-chain",
                    chain: parameters.chain,
                    healingScale: skill.healingScale,
                    attach: attachment(parameters.talent, skill.shieldScale),
                },
                timing,
            ),
            hasTarget: (battle, self) => normalTargets(battle, self).length > 0,
        },
    });
}
