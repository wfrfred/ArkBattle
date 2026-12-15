import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type * as actions from "../../../../core/unit/capability/action/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type AttackTiming,
    type State as AttackState,
    type Prepared,
    type ReleaseCallbacks,
    validateTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import { advanceDrone, type DroneSlots, type StackParameters } from "./drone.js";

export interface Snapshot {
    readonly attack: number;
    readonly multiplier: number;
    readonly attackHit: AttackHit;
}

export type Hit<U extends Operator> = (
    battle: BattleState,
    host: Ref<U>,
    target: Ref<Unit & Vitality>,
    snapshot: Snapshot,
) => BattleState;

export function snapshotAttack(
    battle: BattleState,
    unit: Operator,
    multiplier: number,
    attackHit: AttackHit,
): Snapshot {
    return { attack: resolveAttack(battle, unit), multiplier, attackHit };
}

export function artsHit<U extends Operator>(
    battle: BattleState,
    host: Ref<U>,
    target: Ref<Unit & Vitality>,
    snapshot: Snapshot,
): BattleState {
    const attacker = host.get(battle);
    const request = damage.createRequest({
        attackHit: snapshot.attackHit,
        source: attacker === undefined ? null : host,
        target,
        applyWay: "RANGED",
        parameters: {
            type: "ARTS",
            attack: {
                power: attacker === undefined ? snapshot.attack : resolveAttack(battle, attacker),
                multiplier: snapshot.multiplier,
            },
        },
    });

    return damage.deal(battle, request).state;
}

export function createProjectile<U extends Operator>(id: string, hit: Hit<U>) {
    return singleTarget.create<U, Snapshot>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        hit,
    );
}

export function paired<U extends Operator, P extends DroneSlots>(
    parameters: StackParameters,
    bodyId: string,
    droneId: string,
    hit: Hit<U>,
    multiplier = 1,
) {
    const fire = createVolley<U, P>(bodyId, [droneId], hit, hit);

    return (
        battle: BattleState,
        unit: U,
        target: Ref<Unit & Vitality>,
        action: Ref<actions.Action<P>>,
        attackHit: AttackHit,
    ) => fire(battle, unit, target, action, attackHit, parameters, 1, multiplier);
}

export function createVolley<U extends Operator, P extends DroneSlots>(
    bodyId: string,
    droneIds: readonly string[],
    bodyHit: Hit<U>,
    droneHit: Hit<U>,
) {
    const fireBody = createProjectile(bodyId, bodyHit);
    const drones = droneIds.map((id) => createProjectile(id, droneHit));

    return (
        battle: BattleState,
        unit: U,
        target: Ref<Unit & Vitality>,
        action: Ref<actions.Action<P>>,
        attackHit: AttackHit,
        parameters: StackParameters,
        count: number,
        multiplier = 1,
    ) => {
        const host = ref(unit);
        battle = fireBody(
            battle,
            host,
            target,
            snapshotAttack(battle, unit, multiplier, attackHit),
        );
        // Ordinary funnels share the first ability's advance, including newly unlocked slots.
        const advanced = advanceDrone(battle, action, target, parameters, 0);
        battle = advanced.state;
        const snapshot = snapshotAttack(battle, unit, multiplier * advanced.value, attackHit);

        for (let slot = 0; slot < count; slot++) {
            battle = drones[slot]!(battle, host, target, snapshot);
        }

        return battle;
    };
}

export function selectTargets(battle: BattleState, unit: Operator) {
    return topK(
        all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(unit.position, resolveRange(unit))),
        1,
        hatred(battle),
    ).map(ref);
}

type Timing<U extends Operator, P extends DroneSlots, E extends object> =
    AttackTiming | actions.ActionCallback<P, AttackState<E>, U, AttackTiming>;

type Fire<U extends Operator, P extends DroneSlots, E extends object> = (
    battle: BattleState,
    unit: U,
    target: Ref<Unit & Vitality>,
    action: Ref<actions.Action<P, AttackState<E>>>,
    attackHit: AttackHit,
    segment: number,
) => BattleState;

export function createAttackBehavior<U extends Operator, P extends DroneSlots, E extends object>(
    timing: Timing<U, P, E>,
    fire: Fire<U, P, E>,
) {
    if (typeof timing !== "function") {
        validateTiming(timing);
    }

    const resolveTiming = typeof timing === "function" ? timing : () => timing;

    return {
        onStart: faceTarget,
        prepare(battle, host, self) {
            const targets = selectTargets(battle, host.get(battle)!);

            return {
                state: battle,
                value:
                    targets.length === 0
                        ? null
                        : {
                              hitType: "ARTS",
                              targets,
                              timing: resolveTiming(battle, host, self),
                              data: {},
                          },
            };
        },
        output(battle, host, self, action, segment) {
            const target = self.state.round.targets[0];

            return canReceiveHp(battle, target)
                ? fire(
                      battle,
                      host.get(battle)!,
                      target,
                      action,
                      roundHit(self.state.round),
                      segment,
                  )
                : battle;
        },
    } satisfies Pick<ReleaseCallbacks<P, AttackState<E>, U>, "onStart" | "output"> & {
        readonly prepare: actions.ActionCallback<
            P,
            AttackState<E>,
            U,
            Result<Prepared<object> | null>
        >;
    };
}

export function createNormal<U extends Operator, P extends DroneSlots>(
    initialize: () => P,
    fire: Fire<U, P, object>,
    timing: Timing<U, P, object>,
) {
    return createPrepared<P, object, U>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: initialize() }),
        ...createAttackBehavior<U, P, object>(timing, fire),
    });
}
