import { groundDefaultRangeCandidates } from "../../../common/targeting.js";
import { createWithState, type Attack } from "../../../../common/actions/attack.js";
import {
    ref as executionRef,
    clearCooldown,
    cancel as cancelAction,
    ref as actionRef,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { ref as unitRef } from "../../../../../core/unit/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";

import {
    finish,
    ref as activationRef,
    type ActivationRef,
    type SkillCapability,
    type Definition as SkillDefinition,
} from "../../../../../core/unit/capability/skill/index.js";

import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import {
    calculateDamage,
    applyDamage,
    type Request as DamageRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";

import { sort } from "../../../../../core/common/collection/order.js";

import * as rng from "../../../../../core/battle/rng.js";
import { ATTACK_BEHAVIOR, stun } from "../../../../../core/effects/abnormal/index.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { healSelf } from "./healing.js";
import type { Parameters } from "./parameters.js";

import { type AttackHost, type createNormal } from "./attack.js";

interface SkillAttackState {
    readonly activation: ActivationRef | null;
}

function createAttackS2({
    range,
    attackScale,
    healRatio,
    stunChance,
    stunTicks,
}: Extract<Parameters["skill"], { type: "S2" }>): Attack<
    object,
    SkillAttackState,
    AttackHost & SkillCapability
> {
    return createWithState<object, SkillAttackState, AttackHost & SkillCapability>({
        id: "mudrock/s2",
        tags: [ATTACK_BEHAVIOR],
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const activation = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value: { activation: activation == null ? null : activationRef(activation) },
            };
        },
        period: { type: "FIXED", ticks: 0 },
        timing: { type: "FIXED", windupTicks: 0, recoveryTicks: 0 },
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            const targets = groundDefaultRangeCandidates(battle, self, range);

            return {
                state: battle,
                value: sort(targets, (left, right) => left.ref.id - right.ref.id).map(unitRef),
            };
        },
        applyWay: "MELEE",
        output(state, host, self, action) {
            const source = host.get(state);
            if (source?.skill.activation == null) {
                return state;
            }

            const { applyWay } = action.get(state)!.definition;
            const power = resolveAttack(state, source);
            state = healSelf(state, host, healRatio);

            for (const targetRef of self.state.targets) {
                if (executionRef(self).get(state)?.lifecycle !== "ACTIVE") {
                    return state;
                }

                const currentSource = host.get(state);
                const target = targetRef.get(state);

                if (currentSource?.lifecycle !== "ACTIVE") {
                    return state;
                }

                if (target?.lifecycle !== "ACTIVE" || !hasVitality(target) || !isAlive(target)) {
                    continue;
                }

                const request: DamageRequest = {
                    attackType: "NORMAL",
                    applyWay,
                    source: unitRef(source),
                    killer: unitRef(source),
                    target: unitRef(target),
                    nature: "DAMAGE",
                    hitRecovery: true,
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power, multiplier: attackScale, addition: 0 },
                        penetration: { fixed: 0, proportional: 0 },
                    },
                };
                state = applyDamage(request, calculateDamage(state, request, null), null).state;
                const { state: nextState, value: applyStun } = rng.chance(state, stunChance);
                state = nextState;
                const survivor = unitRef(target).get(state);
                if (applyStun && survivor !== undefined) {
                    state = install(state, unitRef(survivor), stun, {
                        source: unitRef(source),
                        scopes: [],
                        resistable: true,
                        expiration: duration(stunTicks),
                        enabled: true,
                    }).state;
                }
            }

            return state;
        },
        onEnd(state, _host, self) {
            return self.state.data.activation === null
                ? state
                : finish(state, self.state.data.activation);
        },
    });
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttack: ReturnType<typeof createNormal>,
) {
    const { id, range, sp, cost } = skill;
    const action = createAttackS2(skill);
    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const unit = host.get(battle);

                return (
                    unit !== undefined &&
                    groundDefaultRangeCandidates(battle, unit, range).some(() => true)
                );
            },
            onStart(state, host) {
                const unit = host.get(state);
                if (unit === undefined) {
                    return state;
                }

                const execution = unit.action.actions.get(normalAttack)?.execution;
                if (execution !== undefined && execution !== null) {
                    state = cancelAction(state, actionRef(execution), "INTERRUPTED");
                }

                const current = host.get(state);
                if (current?.lifecycle !== "ACTIVE") {
                    return state;
                }

                state = clearCooldown(state, actionRef(current.action.actions.get(normalAttack)!));
                state = clearCooldown(state, actionRef(current.action.actions.get(action)!));

                return state;
            },
        },
    } satisfies SkillDefinition<object, object, ActionCapability & AttackHost>;

    return { action, skill: definition };
}
