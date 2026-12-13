import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";

type Ranger = Unit & Sided & Range & Occupancy;

export function candidates(battle: BattleState, self: Ranger) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(self.position, resolveRange(self)));
}

export function targets(battle: BattleState, self: Ranger, count: number) {
    return topK(candidates(battle, self), count, hatred(battle)).map(ref);
}

export interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function strike(
    battle: BattleState,
    source: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    shot: Shot,
    multiplier: number,
) {
    const unit = source.get(battle);
    const live = unit?.lifecycle === "ACTIVE";

    return damage.deal(
        battle,
        damage.createRequest({
            source: live ? source : null,
            killer: source,
            target,
            attackHit: shot.attackHit,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: { power: live ? resolveAttack(battle, unit) : shot.power, multiplier },
            },
        }),
    ).state;
}
