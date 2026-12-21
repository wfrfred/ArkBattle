import type { State as BattleState } from "../../../../core/battle/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Execution } from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { reportHealingImpact } from "../../../common/actions/event.js";
import { hatred } from "../../../common/targeting.js";

export function wounded(
    battle: BattleState,
    source: Unit & Sided & Occupancy,
    tiles: readonly TilePosition[],
) {
    return all(battle)
        .filter(targeting.healing(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, fromTiles(tiles, source.occupancy.direction)));
}

export function lowestHp(
    battle: BattleState,
    candidates: ReturnType<typeof wounded>,
    count: number,
) {
    return topK(candidates, count, chain(targeting.hpRatio, hatred(battle))).map(ref);
}

export function heal(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    self: Execution,
    targets: readonly Ref<Unit & Vitality>[],
    scale: number,
) {
    for (const target of targets) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        if (canReceiveHp(battle, target)) {
            battle = reportHealingImpact(battle, ref(self), target);
            battle = healing.heal(battle, {
                source: host,
                target,
                parameters: { power: resolveAttack(battle, source), multiplier: scale },
            }).state;
        }
    }

    return battle;
}
