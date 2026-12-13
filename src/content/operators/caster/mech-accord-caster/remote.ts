import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import { sampleHit } from "../../../../core/unit/capability/offense/index.js";
import type { Effect } from "../../../../core/effect/index.js";
import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type {
    ActivationRef,
    SkillCapability,
} from "../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { Operator } from "../../common/unit.js";
import { createProjectile, snapshotAttack, type Hit } from "./attack.js";
import { advanceDrone, initialDrones, type DroneSlots, type StackParameters } from "./drone.js";

type Caster = Operator & actions.ActionCapability & SkillCapability;

export type LockScope = ActivationRef | Ref<Effect>;

interface Lock<U extends Caster> {
    readonly host: Ref<U>;
    readonly target: Ref<Unit>;
    readonly activation: LockScope;
    readonly action: Ref<actions.Action<RemoteDrones<U>>>;
    readonly slot: number;
    readonly nextAttackTick: number;
}

export interface RemoteDrones<U extends Caster> extends DroneSlots {
    readonly locks: readonly (Ref<projectiles.Projectile<Lock<U>>> | null)[];
}

export function lockedTarget(battle: BattleState, unit: Operator, target: Ref<Unit>) {
    const receiver = target.get(battle);

    return receiver !== undefined &&
        targeting.inCategories(["DEFAULT"])(receiver) &&
        targeting.damage(unit)(battle)(receiver)
        ? receiver
        : undefined;
}

type LockTarget<U extends Caster> = (
    battle: BattleState,
    unit: U,
    target: Ref<Unit>,
) => (Unit & Vitality) | undefined;

function setLock<U extends Caster>(
    battle: BattleState,
    action: Ref<actions.Action<RemoteDrones<U>>>,
    slot: number,
    lock: RemoteDrones<U>["locks"][number],
) {
    const current = action.get(battle);
    if (current === undefined) {
        return battle;
    }

    return actions.setState(battle, action, {
        ...current.state,
        locks: current.state.locks.map((previous, index) => (index === slot ? lock : previous)),
    });
}

export function createLocks<U extends Caster>(
    stacks: (battle: BattleState, host: Ref<U>) => StackParameters,
    droneIds: readonly string[],
    hit: Hit<U>,
    eligible: LockTarget<U>,
) {
    function attack(battle: BattleState, self: projectiles.Projectile<Lock<U>>) {
        const { host, target, activation, action, nextAttackTick, slot } = self.state;
        const unit = host.get(battle);
        const receiver = unit === undefined ? undefined : eligible(battle, unit, target);
        if (
            unit?.lifecycle !== "ACTIVE" ||
            activation.get(battle)?.lifecycle !== "ACTIVE" ||
            action.get(battle) === undefined ||
            receiver === undefined
        ) {
            return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
        }

        if (battle.tick < nextAttackTick) {
            return projectiles.update(battle, ref(self), { position: receiver.position });
        }

        battle = projectiles.update(battle, ref(self), {
            position: receiver.position,
            state: {
                ...self.state,
                nextAttackTick: nextAttackTick + actions.resolveAttackPeriod(unit),
            },
        });
        const sampled = sampleHit(battle, unit, "ARTS");
        const advanced = advanceDrone(
            sampled.state,
            action,
            target,
            stacks(sampled.state, host),
            slot,
        );

        return hit(
            advanced.state,
            host,
            ref(receiver),
            snapshotAttack(advanced.state, unit, advanced.value, sampled.value),
        );
    }

    function unlock(battle: BattleState, self: projectiles.Projectile<Lock<U>>) {
        const { action, slot } = self.state;

        return action.get(battle)?.state.locks[slot] === ref(self)
            ? setLock(battle, action, slot, null)
            : battle;
    }

    const drones = droneIds.map(
        (id) =>
            ({
                id,
                onEnter: attack,
                onTick: attack,
                onEnd: unlock,
            }) satisfies projectiles.Definition<Lock<U>>,
    );

    function initialize(): RemoteDrones<U> {
        return { ...initialDrones(drones.length), locks: drones.map(() => null) };
    }

    function acquire(
        battle: BattleState,
        host: Ref<U>,
        action: Ref<actions.Action<RemoteDrones<U>>>,
        activation: LockScope,
        slot: number,
        select: (battle: BattleState, unit: U) => Result<Ref<Unit> | null>,
    ) {
        const unit = host.get(battle);
        if (unit?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const previous = action.get(battle)?.state.locks[slot]?.get(battle);
        if (previous !== undefined) {
            if (
                previous.lifecycle === "ACTIVE" &&
                previous.state.activation === activation &&
                eligible(battle, unit, previous.state.target) !== undefined
            ) {
                return battle;
            }

            battle = projectiles.remove(battle, ref(previous), "EXPLICIT");
        }

        const source = host.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            activation.get(battle)?.lifecycle !== "ACTIVE" ||
            action.get(battle) === undefined
        ) {
            return battle;
        }

        const { state, value: target } = select(battle, source);
        const receiver = target === null ? undefined : eligible(state, source, target);
        if (target === null || receiver === undefined) {
            return state;
        }

        const definition = drones[slot]!;
        const initialized = projectiles.initialize<Lock<U>, object, typeof definition>(state, {
            definition,
            side: source.side.value,
            position: receiver.position,
            state: { host, target, activation, action, slot, nextAttackTick: state.tick },
        });
        battle = setLock(initialized.state, action, slot, ref(initialized.value));

        return projectiles.add(battle, initialized.value);
    }

    return { initialize, acquire };
}

export function createRemote<U extends Caster>(
    parameters: StackParameters,
    bodyId: string,
    droneIds: readonly string[],
    hit: Hit<U>,
    eligible: LockTarget<U>,
) {
    const fireBody = createProjectile(bodyId, hit);

    const { initialize, acquire } = createLocks<U>(() => parameters, droneIds, hit, eligible);

    function fire(
        battle: BattleState,
        unit: U,
        target: Ref<Unit & Vitality>,
        action: Ref<actions.Action<RemoteDrones<U>>>,
        attackHit: AttackHit,
    ) {
        const host = ref(unit);
        const active = unit.skill.activation;
        if (active === null) {
            return battle;
        }

        const activation = ref(active);
        battle = fireBody(battle, host, target, snapshotAttack(battle, unit, 1, attackHit));

        for (let slot = 0; slot < droneIds.length; slot++) {
            battle = acquire(battle, host, action, activation, slot, (state) => ({
                state,
                value: target,
            }));
        }

        return battle;
    }

    return { initialize, fire };
}

export function removeRemotes<U extends Caster>(
    battle: BattleState,
    action: actions.Action<RemoteDrones<U>>,
    activation: LockScope,
) {
    for (const lock of action.state.locks) {
        if (lock?.get(battle)?.state.activation === activation) {
            battle = projectiles.remove(battle, lock, "EXPLICIT");
        }
    }

    return battle;
}
