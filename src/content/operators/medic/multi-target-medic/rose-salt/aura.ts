import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    hasProfession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";

type Host = Unit & Sided & Occupancy & Range;

type Recipient = Unit & Vitality;

export function aura(id: string, child: Definition<object, Recipient>) {
    return contactAura(
        id,
        child,
        (battle, source: Host) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            living(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TOKEN" &&
            target.definition.profession.base !== "TRAP" &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}
