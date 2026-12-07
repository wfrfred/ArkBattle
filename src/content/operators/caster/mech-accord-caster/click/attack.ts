import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type AttackTiming,
    type State as AttackState,
    validateTiming,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { advanceDrone, type DroneStacks } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

function createProjectile(id: string) {
    return singleTarget.create<Click, { readonly attack: number; readonly multiplier: number }>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const attacker = host.get(battle);
            const request = damage.createRequest({
                source: attacker === undefined ? null : host,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.attack
                                : resolveAttack(battle, attacker),
                        multiplier: snapshot.multiplier,
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );
}

export function paired<P extends DroneStacks>(
    parameters: Parameters,
    bodyId: string,
    droneId: string,
) {
    const fireBody = createProjectile(bodyId);
    const fireDrone = createProjectile(droneId);

    return (
        battle: BattleState,
        unit: Click,
        target: Ref<Unit & Vitality>,
        action: Ref<actions.Action<P>>,
    ) => {
        battle = fireBody(battle, ref(unit), target, {
            attack: resolveAttack(battle, unit),
            multiplier: 1,
        });
        const advanced = advanceDrone(battle, action, target, parameters);

        return fireDrone(advanced.state, ref(unit), target, {
            attack: resolveAttack(advanced.state, unit),
            multiplier: advanced.value,
        });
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
    return paired<P>(parameters, "projectile_chr_cammou", "projectile_chr_cammou_funnel");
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
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({
            state: battle,
            value: initialize(),
        }),
        onStart: faceTarget,
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const targets = topK(
                all(battle)
                    .filter(targeting.damage(unit)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        targeting.inRange(
                            unit.position,
                            fromTiles(unit.range.tiles, unit.occupancy.direction),
                        ),
                    ),
                1,
                hatred(battle),
            ).map(ref);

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
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return fire(battle, unit, target, action);
        },
    });
}
