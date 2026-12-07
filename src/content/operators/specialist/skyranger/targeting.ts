import type { State as BattleState } from "../../../../core/battle/index.js";
import { blockedUnits } from "../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";

type Host = Unit & Classification & Occupancy & Blocker & Range;

export function candidates(battle: BattleState, self: Host) {
    const eligible = targeting.damage(self)(battle);
    const inRange = all(battle)
        .filter(eligible)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(self.position, fromTiles(self.range.tiles, self.occupancy.direction)),
        );
    const blocked = blockedUnits(battle, ref(self))
        .filter(eligible)
        .filter(hasLayer)
        .filter(targeting.inCategories(["DEFAULT"]));

    return { inRange, blocked };
}

export function single(battle: BattleState, self: Host) {
    const { inRange, blocked } = candidates(battle, self);

    return blocked
        .concat(() => topK(inRange, 1, hatred(battle)))
        .distinct(ref)
        .take(1)
        .map(ref)
        .toArray();
}
