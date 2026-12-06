import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type AttackTiming,
    type State as AttackState,
    validateTiming,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { attackBolt, candidates } from "../../attack.js";
import { advanceDrone, type DroneStacks } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

const normalBody = attackBolt("projectile_chr_cammou", 10);
const normalDrone = attackBolt("projectile_chr_cammou_funnel", 10);

export function paired<P extends DroneStacks>(
    parameters: Parameters,
    fireBody: typeof normalBody,
    fireDrone: typeof normalDrone,
) {
    return (
        battle: BattleState,
        unit: Click,
        target: Ref<Unit>,
        action: Ref<actions.Action<P>>,
    ) => {
        battle = fireBody(battle, unit, target, 1, null);
        const advanced = advanceDrone(battle, action, target, parameters);

        return fireDrone(advanced.state, unit, target, advanced.value, null);
    };
}

export const normalTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormal<P extends DroneStacks>(parameters: Parameters) {
    return paired<P>(parameters, normalBody, normalDrone);
}

export function createAttack<P extends DroneStacks>(
    initialize: () => P,
    fire: ReturnType<typeof paired<P>>,
    timing: AttackTiming | actions.ActionCallback<P, AttackState, Click, AttackTiming>,
) {
    if (typeof timing !== "function") {
        validateTiming(timing);
    }

    return createPrepared<P, object, Click>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({
            state: battle,
            value: initialize(),
        }),
        onStart: faceTarget,
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const targets = topK(candidates(battle, unit, unit.range.tiles), 1, hatred(battle)).map(
                ref,
            );

            return {
                state: battle,
                value:
                    targets.length === 0
                        ? null
                        : {
                              targets,
                              timing:
                                  typeof timing === "function"
                                      ? timing(battle, host, self)
                                      : timing,
                              data: {},
                          },
            };
        },
        output(battle, host, self, action) {
            const unit = host.get(battle)!;
            const target = self.state.round.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            return fire(battle, unit, target, action);
        },
    });
}
