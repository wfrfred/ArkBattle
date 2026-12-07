import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Classification } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { groundDefaultRangeCandidates } from "../../../common/targeting.js";

type Host = Unit & Classification & Occupancy & Range;

export function candidates(battle: BattleState, source: Host) {
    return groundDefaultRangeCandidates(battle, source, source.range.tiles);
}

export function targets(battle: BattleState, source: Host) {
    return [...candidates(battle, source)].sort((a, b) => a.ref.id - b.ref.id).map(ref);
}
