import { secondsToTicks } from "../../../../core/tick.js";
import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import { ATTACK_BEHAVIOR } from "../../../../core/effects/abnormal/index.js";
import {
    faceTarget,
    type Prepared,
    type PreparedAttackDefinition,
    type AttackTiming,
} from "../../../common/actions/attack.js";

import * as singleTarget from "../../../common/projectiles/single-target.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { hatred, rangeDamageCandidates } from "../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function rangedCandidates(battle: BattleState, unit: Operator) {
    const direction = unit.occupancy.direction;

    return rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range: direction === null ? [] : fromTiles(unit.range.tiles, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function hasTarget(battle: BattleState, unit: Operator): boolean {
    return (
        blockedMeleeCandidates(battle, unit).some(() => true) ||
        rangedCandidates(battle, unit).some(() => true)
    );
}

export function selectTargets(battle: BattleState, unit: Operator, count: number) {
    const blocked = blockedMeleeCandidates(battle, unit).take(count).toArray();
    if (blocked.length === count) {
        return blocked.map(ref);
    }

    const selected = new Set<Ref<Unit>>(blocked.map(ref));

    return [
        ...blocked.map(ref),
        ...topK(
            rangedCandidates(battle, unit).filter((candidate) => !selected.has(ref(candidate))),
            count - blocked.length,
            hatred(battle),
        ).map(ref),
    ];
}

export interface Hit {
    readonly way: "MELEE" | "RANGED";
    readonly type: "PHYSICAL" | "ARTS";
    readonly power: number;
    readonly scale: number;
}

export function impact(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    hit: Hit,
) {
    const attacker = host.get(battle);
    if (hit.way === "MELEE" && attacker?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const source = attacker === undefined ? null : host;

    const request = damage.createRequest({
        source,
        target,
        applyWay: hit.way,
        parameters: {
            type: hit.type,
            attack: {
                power: attacker === undefined ? hit.power : resolveAttack(battle, attacker),
                multiplier: hit.scale,
            },
        },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

export interface Swing {
    readonly way: Hit["way"];
    readonly scale: number;
}

export interface Profile {
    readonly count: number;
    readonly meleeTiming: AttackTiming;
    readonly rangedTiming: AttackTiming;
    readonly rangedScale: number;
}

export function prepare(battle: BattleState, unit: Operator, profile: Profile): Prepared<Swing> {
    const targets = selectTargets(battle, unit, profile.count);
    const blocked = unit.blocker.relations.some((relation) => relation.blocked === targets[0]);

    return {
        targets,
        timing: blocked ? profile.meleeTiming : profile.rangedTiming,
        data: { way: blocked ? "MELEE" : "RANGED", scale: blocked ? 1 : profile.rangedScale },
    };
}

type HitTarget<H extends Operator, S extends Hit> = (
    battle: BattleState,
    host: Ref<Unit & ActionCapability & H>,
    target: Ref<Unit & Vitality>,
    hit: S,
) => BattleState;

export function definition<H extends Operator, E extends Swing, S extends Hit>(input: {
    readonly id: string;
    readonly type: Hit["type"];
    readonly prepare: (
        battle: BattleState,
        host: Ref<Unit & ActionCapability & H>,
    ) => Result<Prepared<E> | null>;
    readonly sample: (battle: BattleState, swing: E, hit: Hit) => Result<S>;
    readonly impact: HitTarget<H, S>;
    readonly launch: HitTarget<H, S>;
}): PreparedAttackDefinition<object, E, H> {
    return {
        id: input.id,
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: input.prepare,
        onStart: faceTarget,
        output(battle, host, execution) {
            const swing = execution.state.round.data;

            for (const target of execution.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(execution).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (target.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }

                const sampled = input.sample(battle, swing, {
                    way: swing.way,
                    scale: swing.scale,
                    type: input.type,
                    power: resolveAttack(battle, source),
                });
                battle =
                    swing.way === "MELEE"
                        ? input.impact(sampled.state, host, target, sampled.value)
                        : input.launch(sampled.state, host, target, sampled.value);
            }

            return battle;
        },
    };
}

export interface AttackProfile extends Profile {
    readonly id: string;
    readonly type: Hit["type"];
    readonly projectileId: string;
    readonly projectileSpeed: number;
}

export function normalDefinition<H extends Operator>(
    profile: AttackProfile,
    hitTarget: HitTarget<H, Hit>,
) {
    return definition<H, Swing, Hit>({
        id: profile.id,
        type: profile.type,
        prepare: (battle, host) => ({
            state: battle,
            value: prepare(battle, host.get(battle)!, profile),
        }),
        sample: (battle, _swing, hit) => ({ state: battle, value: hit }),
        impact: hitTarget,
        launch: singleTarget.create(
            {
                id: profile.projectileId,
                speedPerSecond: profile.projectileSpeed,
                lifetimeTicks: secondsToTicks(10),
            },
            hitTarget,
        ),
    });
}
