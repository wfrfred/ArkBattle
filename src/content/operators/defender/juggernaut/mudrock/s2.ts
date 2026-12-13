import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    roundHit,
    createRelease,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import {
    ref as executionRef,
    clearCooldown,
    cancel as cancelAction,
    ref as actionRef,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { all, ref as unitRef } from "../../../../../core/unit/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";

import {
    finish,
    ref as activationRef,
    type ActivationRef,
    type SkillCapability,
    type Definition as SkillDefinition,
} from "../../../../../core/unit/capability/skill/index.js";

import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { deal, createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";

import { sort } from "../../../../../core/common/collection/order.js";

import * as rng from "../../../../../core/battle/rng.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { healSelf } from "./healing.js";
import type { Parameters } from "./parameters.js";

import type { createNormal } from "./attack.js";

type AttackHost = Sided & Occupancy & Offense;

interface SkillAttackState {
    readonly activation: ActivationRef;
}

const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 20 }],
    minScale: 0.1,
    maxScale: null,
} satisfies ScaledAttackTiming;

function createAttackS2({
    range,
    attackScale,
    healRatio,
    stunChance,
    stunTicks,
}: Extract<Parameters["skill"], { type: "S2" }>) {
    return createRelease<object, SkillAttackState, AttackHost & SkillCapability>({
        id: "mudrock/s2",
        normalAttack: true,
        initialize: (battle) => ({ state: battle, value: {} }),
        period: { type: "ATTACK_SPEED" },
        prepare(battle, host) {
            const activation = host.get(battle)!.skill.activation;
            if (activation?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing,
                    data: { activation: activationRef(activation) },
                },
            };
        },
        applyWay: "MELEE",
        output(state, host, self, action) {
            const source = host.get(state)!;
            if (self.state.round.data.activation.get(state)?.lifecycle !== "ACTIVE") {
                return state;
            }

            const targets = sort(
                all(state)
                    .filter(targeting.damage(source)(state))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(
                        targeting.inRange(
                            source.position,
                            fromTiles(range, source.occupancy.direction),
                        ),
                    ),
                (left, right) => left.ref.id - right.ref.id,
            ).map(unitRef);
            const { applyWay } = action.get(state)!.definition;
            const power = resolveAttack(state, source);
            state = healSelf(state, host, healRatio);

            for (const target of targets) {
                if (executionRef(self).get(state)?.lifecycle !== "ACTIVE") {
                    return state;
                }

                const currentSource = host.get(state);

                if (currentSource?.lifecycle !== "ACTIVE") {
                    return state;
                }

                if (!canReceiveHp(state, target)) {
                    continue;
                }

                const request = createRequest({
                    attackHit: roundHit(self.state.round),
                    applyWay,
                    source: host,
                    target,
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power, multiplier: attackScale },
                    },
                });
                state = deal(state, request).state;
                const { state: nextState, value: applyStun } = rng.chance(state, stunChance);
                state = nextState;
                const survivor = target.get(state);
                if (applyStun && survivor !== undefined) {
                    state = install(state, target, stun, {
                        source: host,
                        scopes: [],
                        resistable: true,
                        durable: false,
                        expiration: duration(stunTicks),
                        enabled: true,
                    }).state;
                }
            }

            return state;
        },
        onEnd(state, _host, self) {
            return finish(state, self.state.round.data.activation);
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
            startup: null,
            ignoreRestrictions: [],
            requirement: cost,
            cost,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const unit = host.get(battle);

                return (
                    unit !== undefined &&
                    all(battle)
                        .filter(targeting.damage(unit)(battle))
                        .filter(targeting.inCategories(["DEFAULT"]))
                        .filter(targeting.inLayers(["GROUND"]))
                        .filter(
                            targeting.inRange(
                                unit.position,
                                fromTiles(range, unit.occupancy.direction),
                            ),
                        )
                        .some(() => true)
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
            onEnd(state, host, self) {
                const execution = host.get(state)!.action.actions.get(action)!.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === activationRef(self)
                    ? cancelAction(state, executionRef(execution), "INTERRUPTED")
                    : state;
            },
        },
    } satisfies SkillDefinition<object, object, ActionCapability & AttackHost>;

    return { action, skill: definition };
}
