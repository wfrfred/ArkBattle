import {
    groundDefaultRangeCandidates,
    selectNormalMeleeTargets,
} from "../../../common/targeting.js";
import * as output from "../../../../common/output.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import {
    create as createAttack,
    createWithState,
    faceTarget,
    type Attack,
} from "../../../../common/actions/attack.js";
import { ref as executionRef } from "../../../../../core/unit/capability/action/index.js";
import { ref as unitRef } from "../../../../../core/unit/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Classification } from "../../../../../core/unit/capability/classification/index.js";

import {
    finish,
    ref as activationRef,
    type ActivationRef,
    type SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";

import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import {
    calculateDamage,
    applyDamage,
    type Request as DamageRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";

import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import { sort } from "../../../../../core/common/collection/order.js";

import { createRng } from "../../../../../core/common/rng.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ATTACK_BEHAVIOR, stun } from "../../../../../core/effects/abnormal/index.js";
import { install } from "../../../../../core/effect/index.js";
import { healSelf } from "./common.js";
import type { Parameters } from "./parameters.js";

export type AttackHost = Classification & Occupancy & Blocker & Offense & Range;

interface SkillAttackState {
    readonly activation: ActivationRef | null;
}

const timing = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 48,
    releaseTicks: 19,
    minScale: 0.1,
    maxScale: 1,
} satisfies AttackSpeedTiming;

export function createNormal(): Attack<object, object, AttackHost> {
    return createAttack<AttackHost>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        timing,
        onStart: faceTarget,
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
            };
        },
        output: (battle, host, self) =>
            output.normalAttack(battle, host, self.state.targets[0], "MELEE", "PHYSICAL").state,
    });
}

export function createS2({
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
                const rng = createRng(state.execution.rngState);
                const applyStun = rng.chance(stunChance);
                state = replaceIn(state, ["execution", "rngState"], rng.state());
                const survivor = unitRef(target).get(state);
                if (applyStun && survivor !== undefined) {
                    state = install(state, unitRef(survivor), stun, {
                        source: unitRef(source),
                        scopes: [],
                        resistable: true,
                        expiration: {
                            type: "DURATION",
                            duration: stunTicks,
                            remaining: stunTicks,
                            rate: [],
                        },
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

export function createS3(): Attack<object, object, AttackHost> {
    return createAttack<AttackHost>({
        id: "mudrock/s3",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 34,
            releaseTicks: 17,
            minScale: 0.1,
            maxScale: null,
        },
        onStart: faceTarget,
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: selectNormalMeleeTargets(
                    battle,
                    self,
                    self.range.tiles,
                    Math.max(1, blocker.resolveCapacity(self.definition.blocker, self.blocker)),
                    (left, right) => left.ref.id - right.ref.id,
                ),
            };
        },
        output(battle, host, self) {
            const execution = executionRef(self);

            for (const target of self.state.targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = output.normalAttack(battle, host, target, "MELEE", "PHYSICAL").state;
            }

            return battle;
        },
    });
}
