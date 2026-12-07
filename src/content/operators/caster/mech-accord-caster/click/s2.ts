import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { ActivationRef, Definition } from "../../../../../core/unit/capability/skill/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { advanceDrone, type DroneStacks } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

import * as modifier from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";

import { createAttack, createNormal, normalTiming } from "./attack.js";

interface Drone extends DroneStacks {
    readonly remote: Ref<projectiles.Projectile<Lock>> | null;
}

interface Lock {
    readonly host: Ref<Click>;
    readonly target: Ref<Unit>;
    readonly activation: ActivationRef;
    readonly action: Ref<actions.Action<Drone>>;
    readonly nextAttackTick: number;
}

type Synchronization = Extract<Parameters["skill"], { type: "S2" }>;

interface Snapshot {
    readonly attack: number;
    readonly multiplier: number;
}

function hit(
    battle: BattleState,
    host: Ref<Click>,
    target: Ref<Unit & Vitality>,
    snapshot: Snapshot,
    skill: Synchronization,
) {
    const roll = rng.chance(battle, skill.stunChance);
    battle = roll.state;

    if (roll.value) {
        battle = install(battle, target, stun, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: true,
            expiration: duration(skill.stunTicks),
        }).state;
    }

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
                        : offense.resolveAttack(battle, attacker),
                multiplier: snapshot.multiplier,
            },
        },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

function lockedTarget(battle: BattleState, unit: Click, target: Ref<Unit>) {
    const receiver = target.get(battle);

    return receiver !== undefined &&
        hasTargetable(receiver) &&
        receiver.targetable.category === "DEFAULT" &&
        targeting.damage(unit)(battle)(receiver)
        ? receiver
        : undefined;
}

function remoteDrone(parameters: Parameters, skill: Synchronization) {
    function attack(battle: BattleState, self: projectiles.Projectile<Lock>) {
        const { host, target, activation, action, nextAttackTick } = self.state;
        const unit = host.get(battle);
        const receiver = unit === undefined ? undefined : lockedTarget(battle, unit, target);
        if (
            unit?.lifecycle !== "ACTIVE" ||
            activation.get(battle)?.lifecycle !== "ACTIVE" ||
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
        const advanced = advanceDrone(battle, action, target, parameters);

        return hit(
            advanced.state,
            host,
            ref(receiver),
            {
                attack: offense.resolveAttack(advanced.state, unit),
                multiplier: advanced.value,
            },
            skill,
        );
    }

    return {
        id: "projectile_chr_cammou_funnel_s2",
        onEnter: attack,
        onTick: attack,
    } satisfies projectiles.Definition<Lock>;
}

function synchronized(
    parameters: Parameters,
    skill: Synchronization,
    normal: ReturnType<typeof createNormal<Drone>>,
) {
    const remoteBody = singleTarget.create<Click, Snapshot>(
        { id: "projectile_chr_cammou_s2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => hit(battle, host, target, snapshot, skill),
    );
    const remote = remoteDrone(parameters, skill);

    return (
        battle: BattleState,
        unit: Click,
        target: Ref<Unit & Vitality>,
        action: Ref<actions.Action<Drone>>,
    ) => {
        const host = ref(unit);
        const active = unit.skill.activation;
        if (active === null) {
            return normal(battle, unit, target, action);
        }

        battle = remoteBody(battle, host, target, {
            attack: offense.resolveAttack(battle, unit),
            multiplier: 1,
        });
        const currentHost = host.get(battle);
        if (
            currentHost?.lifecycle !== "ACTIVE" ||
            ref(active).get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        const previous = action.get(battle)?.state.remote?.get(battle);
        if (previous !== undefined) {
            if (lockedTarget(battle, currentHost, previous.state.target) !== undefined) {
                return battle;
            }

            battle = projectiles.remove(battle, ref(previous), "EXPLICIT");
        }

        const current = action.get(battle);
        const source = host.get(battle);
        const targetUnit = source === undefined ? undefined : lockedTarget(battle, source, target);
        if (
            current === undefined ||
            source?.lifecycle !== "ACTIVE" ||
            ref(active).get(battle)?.lifecycle !== "ACTIVE" ||
            targetUnit === undefined
        ) {
            return battle;
        }

        const initialized = projectiles.initialize<Lock, object, typeof remote>(battle, {
            definition: remote,
            side: source.definition.classification.side,
            position: targetUnit.position,
            state: {
                host,
                target,
                activation: ref(active),
                action,
                nextAttackTick: battle.tick,
            },
        });
        battle = actions.setState(initialized.state, action, {
            ...current.state,
            remote: ref(initialized.value),
        });

        return projectiles.add(battle, initialized.value);
    };
}

const activeTiming = {
    ...normalTiming,
    durationTicks: 34,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
} as const;

function removeRemote(
    battle: BattleState,
    host: Ref<Click>,
    normal: ReturnType<typeof createModeAttack>,
) {
    const drone = host.get(battle)!.action.actions.get(normal)!.state.remote;

    return drone?.get(battle) === undefined
        ? battle
        : projectiles.remove(battle, drone, "EXPLICIT");
}

function reset(battle: BattleState, host: Ref<Click>, normal: ReturnType<typeof createModeAttack>) {
    const previous = host.get(battle)!.action.actions.get(normal)!;
    if (previous.execution !== null) {
        battle = actions.cancel(battle, ref(previous.execution), "INTERRUPTED");
    }

    const current = ref(previous).get(battle);

    return current === undefined ? battle : actions.clearCooldown(battle, ref(current));
}

function createModeAttack(parameters: Parameters, skill: Synchronization) {
    return createAttack<Drone>(
        () => ({ lastTarget: null, stacks: 0, remote: null }),
        synchronized(parameters, skill, createNormal<Drone>(parameters)),
        (battle, host) =>
            host.get(battle)!.skill.activation !== null ? activeTiming : normalTiming,
    );
}

export function createS2(parameters: Parameters, skill: Synchronization) {
    const normal = createModeAttack(parameters, skill);
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME" as const, durationTicks: skill.durationTicks },
        }),
    };
    const attack = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.attackBonus })],
    });
    const remove = offense.removeAttackContribution(skill.id);
    const definition: Definition<object, object, Click> = {
        ...base,
        activation: {
            ...activation,
            onStart(battle, host, active) {
                battle = update(battle, host, compose(attack, setTiles(skill.range)));

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? reset(battle, host, normal)
                    : battle;
            },
            onEnd(battle, host) {
                battle = removeRemote(battle, host, normal);
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(remove, setTiles(unit.definition.range.tiles)),
                );

                return host.get(battle) === undefined ? battle : reset(battle, host, normal);
            },
        },
    };

    return { action: normal, skill: definition };
}
