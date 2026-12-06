import type { State as BattleState } from "../../../../core/battle/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { hatred, rangeDamageCandidates } from "../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../common/targeting.js";

type Host = Unit & Classification & Occupancy & Blocker & Range;

export function candidates(battle: BattleState, self: Host) {
    const inRange = rangeDamageCandidates(battle, self, {
        origin: self.position,
        range:
            self.occupancy.direction === null
                ? []
                : fromTiles(self.range.tiles, self.occupancy.direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
    const blocked = blockedMeleeCandidates(battle, self)
        .filter(hasLayer)
        .filter((target) => target.targetable.category === "DEFAULT")
        .toArray();
    const blockedRefs = new Set<Ref<Unit>>(blocked.map(ref));

    return { inRange, blocked, blockedRefs };
}

export function single(battle: BattleState, self: Host) {
    const { inRange, blocked } = candidates(battle, self);

    return blocked.length > 0 ? [ref(blocked[0]!)] : topK(inRange, 1, hatred(battle)).map(ref);
}
