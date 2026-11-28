import type { State as BattleState } from "../../core/battle/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import type { WorldPosition } from "../../core/geometry/coordinate.js";
import type { Range } from "../../core/geometry/range.js";
import { all as allUnits, type Unit } from "../../core/unit/index.js";
import type { Classification } from "../../core/unit/capability/classification/index.js";
import { hasLayer, type Type as LayerType } from "../../core/unit/capability/layer/index.js";
import { hasTargetable, type Category } from "../../core/unit/capability/targetable/capability.js";

export function rangeDamageCandidates(
    battle: BattleState,
    source: Unit & Classification,
    options: {
        readonly origin: WorldPosition;
        readonly range: Range;
        readonly layers: readonly LayerType[];
        readonly categories: readonly Category[];
    },
) {
    return allUnits(battle)
        .filter(hasTargetable)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(options.categories))
        .filter(hasLayer)
        .filter((target) => options.layers.includes(target.layer.type))
        .filter(targeting.inRange(options.origin, options.range));
}

// The input is already ordered by the primary comparison. Each matching item
// swaps into the prefix; nonmatching items need not retain their relative order.
// The caller owns any subsequent taunt ordering and limit.
export function prioritize<T>(ordered: Iterable<T>, matches: (target: T) => boolean): readonly T[] {
    const result = [...ordered];
    let prefix = 0;

    for (let index = 0; index < result.length; index++) {
        if (matches(result[index]!)) {
            [result[prefix], result[index]] = [result[index]!, result[prefix]!];
            prefix++;
        }
    }

    return result;
}
