import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sample } from "../../../../../core/battle/rng.js";
import { inCategories, inRange } from "../../../../../core/battle/targeting/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";

export function randomAlly(battle: BattleState, source: Unit & Occupancy & Range) {
    const candidates = all(battle)
        .filter((unit) => unit.ref !== source.ref)
        .filter(side("ALLY"))
        .filter(living)
        .filter(isPresent)
        .filter(inCategories(["DEFAULT"]))
        .filter(allowsRestrictions(battle, source))
        .filter(inRange(source.position, resolveRange(source)))
        .map(ref);

    return sample(battle, candidates, 1);
}
