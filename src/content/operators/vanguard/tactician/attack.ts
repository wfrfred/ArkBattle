import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { ActionCapability, Execution } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    create,
    createPrepared,
    faceTarget,
    roundHit,
    type AttackRound,
    type SingleScaledAttackTiming,
    type State,
} from "../../../common/actions/attack.js";
import * as session from "../../../common/actions/session.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function eligibleTargets(battle: BattleState, source: Operator) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

function inRange(battle: BattleState, source: Operator) {
    return eligibleTargets(battle, source).filter(
        targeting.inRange(source.position, resolveRange(source)),
    );
}

export function attackTargets(battle: BattleState, source: Operator) {
    return topK(inRange(battle, source), 1, hatred(battle)).map(ref);
}

type Projectile = Pick<singleTarget.Parameters, "id" | "speedPerSecond">;

export function shotSnapshot(battle: BattleState, source: Operator, round: AttackRound<object>) {
    return { power: resolveAttack(battle, source), attackHit: roundHit(round) };
}

export function physicalImpact(
    battle: BattleState,
    host: Ref<Operator>,
    target: Ref<Unit & Vitality>,
    shot: ReturnType<typeof shotSnapshot>,
) {
    const source = host.get(battle);
    const request = damage.createRequest({
        source: source === undefined ? null : host,
        target,
        attackHit: shot.attackHit,
        applyWay: "RANGED",
        parameters: {
            type: "PHYSICAL",
            attack: {
                power: source === undefined ? shot.power : resolveAttack(battle, source),
            },
        },
    });

    return damage.deal(battle, request).state;
}

export function trackingOutput(projectile: Projectile) {
    const launch = singleTarget.create<Operator, ReturnType<typeof shotSnapshot>>(
        { ...projectile, lifetimeTicks: secondsToTicks(10) },
        physicalImpact,
    );

    return (battle: BattleState, host: Ref<Operator>, self: Execution<State>) => {
        const { round } = self.state;
        const shot = shotSnapshot(battle, host.get(battle)!, round);

        for (const target of round.targets) {
            battle = launch(battle, host, target, shot);
        }

        return battle;
    };
}

export function createRangedAttack(
    id: string,
    timing: SingleScaledAttackTiming,
    projectile: Projectile,
) {
    return create<Operator>({
        id,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        timing,
        select: (battle, host) => ({
            state: battle,
            value: attackTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: trackingOutput(projectile),
    });
}

export function createSessionNormal<H extends Operator & ActionCapability>(
    first: SingleScaledAttackTiming,
    projectile: Projectile,
) {
    const attack = createPrepared<session.State, object, H>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: session.initialize,
        prepare: (battle, host, self) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                data: {},
                targets: attackTargets(battle, host.get(battle)!),
                timing: session.timing(self.state, first),
            },
        }),
        onStart: session.faceTargetOnStart,
        onEnd: session.onEnd,
        output: trackingOutput(projectile),
    });

    function select(battle: BattleState, self: H, alternate: readonly string[] | null) {
        return session.select(
            battle,
            self,
            attack,
            alternate === null && inRange(battle, self).some(() => true),
            alternate ?? [],
        );
    }

    return { attack, select };
}
