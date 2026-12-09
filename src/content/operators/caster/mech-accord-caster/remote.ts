import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import { sampleHit } from "../../../../core/unit/capability/offense/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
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

interface Lock<U extends Caster> {
    readonly host: Ref<U>;
    readonly target: Ref<Unit>;
    readonly activation: ActivationRef;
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

export function createRemote<U extends Caster>(
    parameters: StackParameters,
    bodyId: string,
    droneIds: readonly string[],
    hit: Hit<U>,
    eligible: LockTarget<U>,
) {
    const fireBody = createProjectile(bodyId, hit);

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
        const advanced = advanceDrone(sampled.state, action, target, parameters, slot);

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

        for (const [slot, definition] of drones.entries()) {
            const currentHost = host.get(battle);
            if (
                currentHost?.lifecycle !== "ACTIVE" ||
                activation.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                break;
            }

            const previous = action.get(battle)?.state.locks[slot]?.get(battle);
            if (previous !== undefined) {
                if (
                    previous.lifecycle === "ACTIVE" &&
                    previous.state.activation === activation &&
                    eligible(battle, currentHost, previous.state.target) !== undefined
                ) {
                    continue;
                }

                battle = projectiles.remove(battle, ref(previous), "EXPLICIT");
            }

            const current = action.get(battle);
            const source = host.get(battle);
            const targetUnit = source === undefined ? undefined : eligible(battle, source, target);
            if (
                current === undefined ||
                source?.lifecycle !== "ACTIVE" ||
                activation.get(battle)?.lifecycle !== "ACTIVE" ||
                targetUnit === undefined
            ) {
                break;
            }

            const initialized = projectiles.initialize<Lock<U>, object, typeof definition>(battle, {
                definition,
                side: source.side.value,
                position: targetUnit.position,
                state: {
                    host,
                    target,
                    activation,
                    action,
                    slot,
                    nextAttackTick: battle.tick,
                },
            });
            battle = setLock(initialized.state, action, slot, ref(initialized.value));
            battle = projectiles.add(battle, initialized.value);
        }

        return battle;
    }

    return { initialize, fire };
}

export function removeRemotes<U extends Caster>(
    battle: BattleState,
    action: actions.Action<RemoteDrones<U>>,
    activation: ActivationRef,
) {
    for (const lock of action.state.locks) {
        if (lock?.get(battle)?.state.activation === activation) {
            battle = projectiles.remove(battle, lock, "EXPLICIT");
        }
    }

    return battle;
}
