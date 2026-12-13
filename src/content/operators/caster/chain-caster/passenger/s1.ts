import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, hasTarget, type Round } from "../attack.js";
import { normal, projectile, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Passenger } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    return replacement.create<object, Round, Passenger>({
        ...slot,
        skill,
        normal: normal<replacement.Round<Round>>(parameters),
        enhanced: {
            ...behavior<Passenger, replacement.Round<Round>>({
                ...projectile(skill.chain, parameters.analysis),
                projectileId: "projectile_chr_pasngr_s1",
                attackScale: skill.scale,
                timing,
            }),
            hasTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
        },
    });
}
