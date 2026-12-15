import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { artsHit, createAttackBehavior, paired, selectTargets } from "../attack.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Minimalist } from "./unit.js";

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [
        { type: "RELEASE", offsetTicks: 10 },
        { type: "RELEASE", offsetTicks: 16 },
    ],
    minScale: 0.1,
    maxScale: null,
};

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormalVolley(parameters);
    const first = paired<Minimalist, DroneSlots>(
        parameters,
        "projectile_chr_malist_s1s2",
        "projectile_chr_malist_funnel",
        artsHit,
        skill.scale,
    );
    const second = paired<Minimalist, DroneSlots>(
        parameters,
        "projectile_chr_malist_s2_2",
        "projectile_chr_malist_funnel_2",
        artsHit,
        skill.scale,
    );

    return replacement.create<DroneSlots, object, Minimalist>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle: BattleState) => ({ state: battle, value: initialDrones(1) }),
        skill,
        normal: createAttackBehavior<Minimalist, DroneSlots, replacement.Round>(
            normalTiming,
            normal,
        ),
        enhanced: {
            ...createAttackBehavior<Minimalist, DroneSlots, replacement.Round>(
                timing,
                (battle, unit, target, action, attackHit, segment) =>
                    (segment === 0 ? first : second)(battle, unit, target, action, attackHit),
            ),
            hasTarget: (battle, unit) => selectTargets(battle, unit).length > 0,
        },
    });
}
