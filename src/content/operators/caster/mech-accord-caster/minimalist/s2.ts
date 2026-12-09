import type { State as BattleState } from "../../../../../core/battle/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { artsHit, paired, selectTargets } from "../attack.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import { createNormal, normalTiming } from "./attack.js";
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

type Fire = ReturnType<typeof createNormal>;

function behavior(
    timing: ScaledAttackTiming,
    fire: (segment: number) => Fire,
): replacement.ReplacementBehavior<DroneSlots, object, Minimalist> {
    return {
        onStart: faceTarget,
        prepare(battle, host) {
            const targets = selectTargets(battle, host.get(battle)!);

            return {
                state: battle,
                value: { hitType: "ARTS", targets, timing, data: {} },
            };
        },
        output(battle, host, self, action, segment) {
            const target = self.state.round.targets[0];

            return canReceiveHp(battle, target)
                ? fire(segment)(
                      battle,
                      host.get(battle)!,
                      target,
                      action,
                      roundHit(self.state.round),
                  )
                : battle;
        },
    };
}

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormal(parameters);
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
        normal: behavior(normalTiming, () => normal),
        enhanced: {
            ...behavior(timing, (segment) => (segment === 0 ? first : second)),
            hasTarget: (battle, unit) => selectTargets(battle, unit).length > 0,
        },
    });
}
