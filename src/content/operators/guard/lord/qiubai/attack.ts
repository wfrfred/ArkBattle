import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as blocking from "../../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { sort } from "../../../../../core/common/collection/order.js";
import type { Range } from "../../../../../core/geometry/range.js";
import type { Type as Layer } from "../../../../../core/unit/capability/layer/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { impact, normalDefinition } from "../action.js";
import type { Qiubai } from "./unit.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: null,
};

export function normalBehavior(rangedScale: number) {
    return normalDefinition<Qiubai>(
        {
            id: "normal-attack",
            type: "PHYSICAL",
            count: 1,
            meleeTiming: timing,
            rangedTiming: timing,
            rangedScale,
            projectileId: "projectile_chr_qiubai",
            projectileSpeed: 10,
        },
        impact,
    );
}

export function swordTargets(
    battle: BattleState,
    source: Qiubai,
    range: Range,
    layers: readonly Layer[],
) {
    const eligible = targeting.damage(source)(battle);
    const category = targeting.inCategories(["DEFAULT"]);
    const layer = targeting.inLayers(layers);

    return blocking
        .blockedUnits(battle, ref(source))
        .filter(eligible)
        .filter(category)
        .filter(layer)
        .concat(() =>
            sort(
                all(battle)
                    .filter(eligible)
                    .filter(category)
                    .filter(layer)
                    .filter(targeting.inRange(source.position, range)),
                hatred(battle),
            ),
        )
        .distinct(ref)
        .map(ref);
}
