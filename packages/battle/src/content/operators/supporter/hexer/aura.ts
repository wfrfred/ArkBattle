import type { Definition } from "../../../../core/effect/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { contactAura } from "../../../common/aura.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import {
    areHostile,
    hasSide,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";

export type FieldHost = Unit & Sided & Range & Occupancy;

export function enemyAura<S extends object, T extends object>(
    id: string,
    child: Definition<S, Unit & T>,
    qualifies: (target: Unit) => target is Unit & T,
) {
    return contactAura(
        id,
        child,
        (battle, source: FieldHost) =>
            all(battle).filter(targeting.inRange(source.position, resolveRange(source))),
        (battle: BattleState, source, target): target is Unit & T =>
            qualifies(target) &&
            hasSide(target) &&
            areHostile(source, target) &&
            isPresent(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}
