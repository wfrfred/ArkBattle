import type { State as BattleState } from "../../../../core/battle/index.js";
import type { ApplyWay, AttackHit } from "../../../../core/battle/resource/damage.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { ExecutionRef } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    type AttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { reportAttackImpact } from "../../../common/actions/event.js";
import * as projectileEvents from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

type Target = Unit & Vitality;

export type Attachment = (
    battle: BattleState,
    source: Ref<Unit> | null,
    target: Ref<Target>,
) => BattleState;

export function candidates(battle: BattleState, self: Operator) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(self.position, resolveRange(self)));
}

export function selectTargets(battle: BattleState, self: Operator, count: number) {
    return topK(candidates(battle, self), count, hatred(battle)).map(ref);
}

interface Shot {
    readonly power: number;
    readonly attackHit: AttackHit;
}

function artsHit(applyWay: ApplyWay, multiplier: number, attach: Attachment) {
    return (battle: BattleState, host: Ref<Operator>, target: Ref<Target>, shot: Shot) => {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        battle = attach(battle, host.get(battle) === undefined ? null : host, target);

        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const current = host.get(battle);
        const power = current === undefined ? shot.power : resolveAttack(battle, current);

        return damage.deal(
            battle,
            damage.createRequest({
                source: current === undefined ? null : host,
                target,
                attackHit: shot.attackHit,
                applyWay,
                parameters: { type: "ARTS", attack: { power, multiplier } },
            }),
        ).state;
    };
}

type Output = (
    battle: BattleState,
    host: Ref<Operator>,
    execution: ExecutionRef,
    targets: readonly Ref<Target>[],
    attackHit: AttackHit,
) => BattleState;

function forTargets(
    hit: (
        battle: BattleState,
        host: Ref<Operator>,
        target: Ref<Target>,
        shot: Shot,
        execution: ExecutionRef,
    ) => BattleState,
): Output {
    return (battle, host, execution, targets, attackHit) => {
        for (const target of targets) {
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (canReceiveHp(battle, target)) {
                const shot = { power: resolveAttack(battle, owner), attackHit };
                battle = hit(battle, host, target, shot, execution);
            }
        }

        return battle;
    };
}

export function directAttack(multiplier: number, attach: Attachment): Output {
    const hit = artsHit("MELEE", multiplier, attach);

    return forTargets((battle, host, target, shot, execution) => {
        battle = reportAttackImpact(battle, execution, target);

        return hit(battle, host, target, shot);
    });
}

export function projectile(
    id: string,
    speedPerSecond: number,
    multiplier: number,
    attach: Attachment,
) {
    const hit = artsHit("RANGED", multiplier, attach);

    return tracking.standard<Operator, Target, Shot>(
        { id, speedPerSecond, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            const { source, target, snapshot } = self.state;

            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, target);

            return hit(battle, source, target, snapshot);
        },
    );
}

export function volley(launch: ReturnType<typeof projectile>): Output {
    return forTargets((battle, host, target, shot) => launch(battle, host, target, shot).state);
}

export function normalAttack(
    targets: number,
    timing: SingleScaledAttackTiming,
    launch: ReturnType<typeof projectile>,
) {
    const fire = volley(launch);

    return {
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "ARTS",
        timing,
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, targets),
        }),
        output: (battle, host, self) =>
            fire(battle, host, ref(self), self.state.round.targets, roundHit(self.state.round)),
    } satisfies AttackDefinition<Operator>;
}
