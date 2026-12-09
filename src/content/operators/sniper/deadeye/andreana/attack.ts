import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { candidates, compare } from "../targeting.js";
import type { Andreana } from "./unit.js";

type Target = Unit & Vitality;

export interface Shot {
    readonly power: number;
    readonly attackHit: AttackHit;
}

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 50,
    triggers: [{ type: "RELEASE", offsetTicks: 21 }],
    minScale: 0.1,
    maxScale: 1,
};

export function impact(battle: BattleState, host: Ref<Andreana>, target: Ref<Target>, shot: Shot) {
    const source = host.get(battle);
    const request = damage.createRequest({
        attackHit: shot.attackHit,
        source: source === undefined ? null : host,
        target,
        applyWay: "RANGED",
        parameters: {
            type: "PHYSICAL",
            attack: { power: source === undefined ? shot.power : resolveAttack(battle, source) },
        },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

export function createShot(
    id: string,
    filter: (unit: Target) => boolean,
    launch: ReturnType<typeof singleTarget.create<Andreana, Shot>>,
) {
    return attack<Andreana>({
        id,
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: topK(candidates(battle, source).filter(filter), 1, compare(battle)).map(ref),
            };
        },
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launch(battle, host, execution.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(execution.state.round),
            }),
    });
}

export function createNormal() {
    const launch = singleTarget.create<Andreana, Shot>(
        { id: "projectile_chr_cuttle", speedPerSecond: 15, lifetimeTicks: secondsToTicks(7) },
        impact,
    );

    return createShot("normal-attack", () => true, launch);
}
