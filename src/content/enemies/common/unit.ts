import { enemyBursts } from "../../../core/effects/elemental/index.js";
import type { Unit } from "../../../core/unit/index.js";
import type { Sided, Ranked, Tags } from "../../../core/unit/capability/classification/index.js";
import type { Elemental } from "../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../core/unit/capability/layer/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";
import type { Targetable } from "../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import { elemental, offense, targetable, vitality } from "../../common/capabilities.js";
import type { BaseParameters } from "./parameters.js";

export type Enemy = Unit &
    Sided &
    Ranked &
    Tags &
    Vitality &
    Elemental &
    Offense &
    Targetable &
    Layer &
    Hitbox &
    Facing;

export function baseUnit(parameters: BaseParameters & { readonly id: string }) {
    return {
        id: parameters.id,
        side: { value: "ENEMY" },
        rank: { value: parameters.rank },
        tags: { groups: [], filters: parameters.filterTags },
        targetable: targetable("DEFAULT", "ROUTE_DISTANCE", parameters.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.2 } },
        facing: { restrictions: [] },
        vitality: vitality(parameters),
        offense: offense(parameters.attack),
        elemental: elemental({
            maxEp: parameters.rank === "BOSS" ? 2000 : 1000,
            elementResistance: parameters.elementResistance,
            damageResistance: parameters.damageResistance,
            bursts: enemyBursts,
        }),
    } satisfies Omit<Enemy["definition"], "hooks" | "layer">;
}
