import type { State as BattleState } from "../../../../core/battle/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export type Recipient = Unit & Vitality;

export function candidates(battle: BattleState, source: Operator) {
    return all(battle)
        .filter(targeting.healing(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function inRange(source: Operator) {
    return targeting.inRange(
        source.position,
        fromTiles(source.range.tiles, source.occupancy.direction),
    );
}

export const priority = (battle: BattleState) => chain(targeting.hpRatio, hatred(battle));

export function heal(
    battle: BattleState,
    source: Ref<Operator>,
    target: Ref<Recipient>,
    cachedAttack: number,
    scale: number,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const owner = source.get(battle);
    const request = {
        source: owner === undefined ? null : source,
        target,
        parameters: {
            power: owner === undefined ? cachedAttack : resolveAttack(battle, owner),
            multiplier: scale,
        },
    };

    return healing.applyHealing(request, healing.calculateHealing(battle, request, null), null)
        .state;
}

export function normal(id: string, speedPerSecond: number, timing: SingleScaledAttackTiming) {
    const launch = singleTarget.create<Operator, { readonly attack: number }>(
        { id, speedPerSecond, lifetimeTicks: secondsToTicks(10) },
        (battle, source, target, snapshot) => heal(battle, source, target, snapshot.attack, 1),
    );

    return create<Operator>({
        id: "normal-heal",
        normalAttack: true,
        applyWay: "NONE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: topK(
                    candidates(battle, source).filter(inRange(source)),
                    1,
                    priority(battle),
                ).map(ref),
            };
        },
        onStart: faceTarget,
        output(battle, host, execution) {
            return launch(battle, host, execution.state.round.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
            });
        },
    });
}
