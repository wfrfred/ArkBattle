import * as replacement from "../../../../common/actions/replacement.js";
import { behavior } from "../action.js";
import { healingChain, normal, select, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mon3tr } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const enhanced = replacement.create<object, object, Mon3tr>({
        ...slot,
        skill,
        normal: normal<replacement.Round>(parameters),
        enhanced: {
            ...behavior<replacement.Round, Mon3tr>(
                {
                    projectileId: "projectile_chr_monstr_s1",
                    chain: healingChain({ ...parameters.chain, maxTargets: skill.maxTargets }),
                    healingScale: skill.healingScale,
                    attach: (battle) => battle,
                },
                timing(17),
                select,
            ),
            hasTarget: (battle, self) => select(battle, self).length > 0,
        },
    });

    return { skill: enhanced.skill, action: { definitions: [enhanced.action] } };
}
