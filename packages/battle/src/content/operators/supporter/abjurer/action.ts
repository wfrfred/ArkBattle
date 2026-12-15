import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type SingleAttackTiming,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";
import { healOnHit, type HealSnapshot } from "../../common/healing.js";

export type Target = Unit & Vitality;

function selectEnemies(limit: number) {
    return (battle: BattleState, host: Ref<Operator>) => {
        const self = host.get(battle)!;

        return {
            state: battle,
            value: topK(
                all(battle)
                    .filter(targeting.damage(self)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(targeting.inRange(self.position, resolveRange(self))),
                limit,
                hatred(battle),
            ).map(ref),
        };
    };
}

export function selectHealTargets(limit: number) {
    return (battle: BattleState, host: Ref<Operator>) => {
        const self = host.get(battle)!;

        return {
            state: battle,
            value: topK(
                all(battle)
                    .filter(targeting.healing(self)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(hasLayer)
                    .filter(targeting.inRange(self.position, resolveRange(self))),
                limit,
                chain(targeting.hpRatio, hatred(battle)),
            ).map(ref),
        };
    };
}

function arts(id: string, speed: number) {
    const launch = singleTarget.create<
        Operator,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const attacker = host.get(battle);
            const source = attacker === undefined ? null : host;

            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.power
                                : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.deal(battle, request).state;
        },
    );

    return (
        battle: BattleState,
        host: Ref<Operator>,
        targets: readonly Ref<Target>[],
        attackHit: AttackHit,
    ) => {
        const power = resolveAttack(battle, host.get(battle)!);

        for (const target of targets) {
            battle = launch(battle, host, target, { power, attackHit });
        }

        return battle;
    };
}

function restore(id: string, speed: number, scale: number) {
    const launch = singleTarget.create<Operator, HealSnapshot>(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => healOnHit(battle, host, target, snapshot, scale).state,
    );

    return (battle: BattleState, host: Ref<Operator>, targets: readonly Ref<Target>[]) => {
        const power = resolveAttack(battle, host.get(battle)!);

        for (const target of targets) {
            battle = launch(battle, host, target, { power });
        }

        return battle;
    };
}

export function timing(release: number, maxScale: number | null): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 48,
        triggers: [{ type: "RELEASE", offsetTicks: release }],
        minScale: 0.1,
        maxScale,
    };
}

export function createNormal(
    id: string,
    speed: number,
    timing: SingleScaledAttackTiming,
    limit: number,
) {
    const output = arts(id, speed);

    return attack<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: selectEnemies(limit),
        onStart: faceTarget,
        output: (battle, host, { state: { round } }) =>
            output(battle, host, round.targets, roundHit(round)),
    });
}

export function createRestore(
    id: string,
    speed: number,
    timing: SingleAttackTiming,
    limit: number,
    scale: number,
) {
    const launch = restore(id, speed, scale);

    return attack<Operator>({
        id: "normal-heal",
        normalAttack: true,
        hitType: null,
        applyWay: "NONE",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: selectHealTargets(limit),
        onStart: faceTarget,
        output: (battle, host, self) => launch(battle, host, self.state.round.targets),
    });
}

export function select(normal: string, restore: string) {
    return (state: BattleState, self: Unit & SkillCapability) => ({
        state,
        value: self.skill.activation === null ? [normal] : [restore],
    });
}
