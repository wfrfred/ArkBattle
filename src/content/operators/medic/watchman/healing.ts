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
import { type SingleScaledAttackTiming } from "../../../common/actions/attack.js";
import { createTrackingHeal } from "../../common/healing.js";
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

export function createNormal(id: string, speedPerSecond: number, timing: SingleScaledAttackTiming) {
    return createTrackingHeal<Operator>({
        projectile: { id, speedPerSecond, lifetimeTicks: secondsToTicks(10) },
        multiplier: 1,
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
    });
}
