import type { State as BattleState } from "../../../../core/battle/index.js";
import { createRequest, deal } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { ExecutionRef } from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { hatred } from "../../../common/targeting.js";
import { roundHit, type ReleaseRound } from "../../../common/actions/attack.js";
import { reportAttackImpact } from "../../../common/actions/event.js";

type Caster = Unit & Sided & Occupancy & Range;

export type Target = Ref<Unit & Vitality>;

export function enemies(battle: BattleState, source: Caster) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function selectPrimary(battle: BattleState, host: Ref<Caster>) {
    return {
        state: battle,
        value: topK(enemies(battle, host.get(battle)!), 1, hatred(battle)).map(ref),
    };
}

export function hit(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    execution: ExecutionRef,
    target: Target,
    round: ReleaseRound<object>,
    scale: number,
) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    return deal(
        reportAttackImpact(battle, execution, target),
        createRequest({
            source: host,
            target,
            applyWay: "MELEE",
            attackHit: roundHit(round),
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, source), multiplier: scale },
            },
        }),
    ).state;
}
