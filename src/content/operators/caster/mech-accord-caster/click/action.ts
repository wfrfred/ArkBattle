import type { State as BattleState } from "../../../../../core/battle/index.js";
import { damage } from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR, stun } from "../../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { attackBolt, candidates, strike, type Control } from "../../attack.js";
import { advanceDrone, type DroneStacks } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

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

const normalBody = attackBolt("projectile_chr_cammou", 10);
const enhancedBody = attackBolt("projectile_chr_cammou_s1", 10);
const remoteBody = attackBolt("projectile_chr_cammou_s2", 10);
const normalDrone = attackBolt("projectile_chr_cammou_funnel", 10);
const enhancedDrone = attackBolt("projectile_chr_cammou_funnel_s1", 10);

function lockedTarget(battle: BattleState, unit: Click, target: Ref<Unit>) {
    const receiver = target.get(battle);

    return receiver !== undefined &&
        hasTargetable(receiver) &&
        receiver.targetable.category === "DEFAULT" &&
        damage(unit)(battle)(receiver)
        ? receiver
        : undefined;
}

function remoteDrone(parameters: Parameters, control: Control) {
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

        return strike(advanced.state, host, ref(receiver), {
            attack: resolveAttack(advanced.state, unit),
            multiplier: advanced.value,
            control,
        });
    }

    return {
        id: "projectile_chr_cammou_funnel_s2",
        onEnter: attack,
        onTick: attack,
    } satisfies projectiles.Definition<Lock>;
}

function paired(
    parameters: Parameters,
    fireBody: typeof normalBody,
    fireDrone: typeof normalDrone,
) {
    return (
        battle: BattleState,
        unit: Click,
        target: Ref<Unit>,
        action: Ref<actions.Action<Drone>>,
    ) => {
        battle = fireBody(battle, unit, target, 1, null);
        const advanced = advanceDrone(battle, action, target, parameters);

        return fireDrone(advanced.state, unit, target, advanced.value, null);
    };
}

function synchronized(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof paired>,
) {
    const control = {
        effect: stun,
        resistable: true,
        chance: skill.stunChance,
        durationTicks: skill.stunTicks,
    };
    const remote = remoteDrone(parameters, control);

    return (
        battle: BattleState,
        unit: Click,
        target: Ref<Unit>,
        action: Ref<actions.Action<Drone>>,
    ) => {
        const host = ref(unit);
        const active = unit.skill.activation;
        if (active === null) {
            return normal(battle, unit, target, action);
        }

        battle = remoteBody(battle, unit, target, 1, control);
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

export function create(parameters: Parameters) {
    const { skill } = parameters;
    const normal = paired(parameters, normalBody, normalDrone);
    const enhanced = paired(parameters, enhancedBody, enhancedDrone);
    const fire =
        skill.type === "S2"
            ? synchronized(parameters, skill, normal)
            : (
                  battle: BattleState,
                  unit: Click,
                  target: Ref<Unit>,
                  action: Ref<actions.Action<Drone>>,
              ) =>
                  (unit.skill.activation === null ? normal : enhanced)(
                      battle,
                      unit,
                      target,
                      action,
                  );
    const timing = {
        type: "ATTACK_SPEED",
        beginTicks: 0,
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks: 17 }],
        minScale: 0.1,
        maxScale: 1,
    } as const;
    const activeTiming = {
        ...timing,
        durationTicks: 34,
        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    } as const;

    return createWithState<Drone, object, Click>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({
            state: battle,
            value: { lastTarget: null, stacks: 0, remote: null },
        }),
        prepare: (battle) => ({ state: battle, value: {} }),
        timing:
            skill.type === "S2"
                ? (battle, host) =>
                      host.get(battle)!.skill.activation !== null ? activeTiming : timing
                : timing,
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: topK(candidates(battle, unit, unit.range.tiles), 1, hatred(battle)).map(ref),
            };
        },
        output(battle, host, self, action) {
            const unit = host.get(battle)!;
            const target = self.state.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            return fire(battle, unit, target, action);
        },
    });
}

export function removeRemote(
    battle: BattleState,
    host: Ref<Click>,
    normal: ReturnType<typeof create>,
) {
    const drone = host.get(battle)!.action.actions.get(normal)!.state.remote;

    return drone?.get(battle) === undefined
        ? battle
        : projectiles.remove(battle, drone, "EXPLICIT");
}

export function reset(battle: BattleState, host: Ref<Click>, normal: ReturnType<typeof create>) {
    const previous = host.get(battle)!.action.actions.get(normal)!;
    if (previous.execution !== null) {
        battle = actions.cancel(battle, ref(previous.execution), "INTERRUPTED");
    }

    const current = ref(previous).get(battle);

    return current === undefined ? battle : actions.clearCooldown(battle, ref(current));
}
