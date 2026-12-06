import { groundDefaultRangeCandidates } from "../../../common/targeting.js";
import { createPrepared, type Attack } from "../../../../common/actions/attack.js";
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
    createRequest,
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
    return createPrepared<object, SkillAttackState, AttackHost & SkillCapability>({
        id: "mudrock/s2",
        tags: [ATTACK_BEHAVIOR],
        initialize: (battle) => ({ state: battle, value: {} }),
        period: { type: "FIXED", ticks: 0 },
        prepare(battle, host) {
            const self = host.get(battle)!;
            const targets = sort(
                groundDefaultRangeCandidates(battle, self, range),
                (left, right) => left.ref.id - right.ref.id,
            ).map(unitRef);
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            const activation = self.skill.activation;

            return {
                state: battle,
                value: {
                    targets,
                    timing: {
                        type: "FIXED",
                        durationTicks: 0,
                        triggers: [{ type: "RELEASE", offsetTicks: 0 }],
                    },
                    data: { activation: activation === null ? null : activationRef(activation) },
                },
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

            for (const targetRef of self.state.round.targets) {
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

                const request = createRequest({
                    applyWay,
                    source: unitRef(source),
                    target: unitRef(target),
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power, multiplier: attackScale },
                    },
                });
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
            return self.state.round.data.activation === null
                ? state
                : finish(state, self.state.round.data.activation);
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
