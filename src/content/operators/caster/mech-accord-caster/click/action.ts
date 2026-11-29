import type { State as BattleState } from "../../../../../core/battle/index.js";
import { damage } from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR, stun } from "../../../../../core/effects/control.js";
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
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

interface Drone {
    readonly lastTarget: Ref<Unit> | null;
    readonly stacks: number;
    readonly remote: Ref<projectiles.Projectile<Lock>> | null;
}

interface Lock {
    readonly host: Ref<Click>;
    readonly target: Ref<Unit>;
    readonly activation: ActivationRef;
    readonly action: Ref<actions.Action<Drone>>;
    readonly nextAttackTick: number;
}

const body = attackBolt("projectile_chr_cammou", 10);
const enhancedBody = attackBolt("projectile_chr_cammou_s1", 10);
const remoteBody = attackBolt("projectile_chr_cammou_s2", 10);
const droneBolt = attackBolt("projectile_chr_cammou_funnel", 10);
const enhancedDrone = attackBolt("projectile_chr_cammou_funnel_s1", 10);

function advanceDrone(
    battle: BattleState,
    action: Ref<actions.Action<Drone>>,
    target: Ref<Unit>,
    parameters: Parameters,
) {
    const { state } = action.get(battle)!;
    const stacks =
        state.lastTarget === target ? Math.min(parameters.maxStacks, state.stacks + 1) : 0;

    return {
        state: actions.setState(battle, action, { ...state, lastTarget: target, stacks }),
        value: Math.min(
            parameters.maxScale,
            parameters.initialScale + parameters.scalePerStack * stacks,
        ),
    };
}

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

        battle = projectiles.update(battle, ref(self), { position: receiver.position });

        if (battle.tick < nextAttackTick) {
            return battle;
        }

        battle = projectiles.update(battle, ref(self), {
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

export function create(parameters: Parameters) {
    const { skill } = parameters;
    const control =
        skill.type === "SYNCHRONIZED_ATTACK"
            ? { effect: stun, chance: skill.stunChance, durationTicks: skill.stunTicks }
            : null;
    const remote = control === null ? null : remoteDrone(parameters, control);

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
        timing(battle, host) {
            const active = host.get(battle)?.skill.activation != null && remote !== null;

            return {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: active ? 34 : 45,
                releaseTicks: active ? 15 : 17,
                minScale: 0.1,
                maxScale: 1,
            };
        },
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle);
            if (unit === undefined) {
                return { state: battle, value: [] };
            }

            const range =
                unit.skill.activation !== null && skill.type === "SYNCHRONIZED_ATTACK"
                    ? skill.range
                    : parameters.range;

            return {
                state: battle,
                value: topK(candidates(battle, unit, range), 1, hatred(battle)).map(ref),
            };
        },
        output(battle, host, self, action) {
            const unit = host.get(battle)!;
            const target = self.state.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            const active = unit.skill.activation;
            if (active !== null && remote !== null) {
                battle = remoteBody(battle, unit, target, 1, control);
                const previous = action.get(battle)?.state.remote?.get(battle);
                if (previous !== undefined) {
                    if (lockedTarget(battle, unit, previous.state.target) !== undefined) {
                        return battle;
                    }

                    battle = projectiles.remove(battle, ref(previous), "EXPLICIT");
                }

                const current = action.get(battle);
                const source = host.get(battle);
                const targetUnit =
                    source === undefined ? undefined : lockedTarget(battle, source, target);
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
            }

            battle = (active === null ? body : enhancedBody)(battle, unit, target, 1, null);
            const advanced = advanceDrone(battle, action, target, parameters);

            return (active === null ? droneBolt : enhancedDrone)(
                advanced.state,
                unit,
                target,
                advanced.value,
                null,
            );
        },
    });
}
