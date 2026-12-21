import * as replacement from "../../../../common/actions/replacement.js";
import { artsHit, directAttack, type Round } from "../attack.js";
import { primaryCandidates, selectPrimary } from "../targeting.js";
import { timing, withFinishingTouch, type Attack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Dusk } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: Attack,
    token: Parameters["freeling"],
) {
    const enhanced = directAttack<Dusk>(
        timing,
        1.7,
        selectPrimary,
        "PRIMARY_FIRST",
        (battle, host, execution, target, hit) =>
            artsHit(battle, host, execution, target, skill.scale, hit),
    );

    return replacement.create<object, Round, Dusk>({
        ...normal,
        normal,
        skill,
        enhanced: {
            ...withFinishingTouch(enhanced, token),
            hasTarget: (battle, unit) => primaryCandidates(battle, unit).some(() => true),
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
        },
    });
}
