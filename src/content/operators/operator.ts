import { ref, type Unit } from "../../core/unit/index.js";
import type { Blocker } from "../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../core/unit/capability/classification/index.js";
import type { Deployable } from "../../core/unit/capability/deployable/index.js";
import type { Elemental } from "../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../core/unit/capability/offense/index.js";
import type { Range } from "../../core/unit/capability/range/index.js";
import type { Targetable } from "../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../core/unit/capability/vitality/index.js";
import type { State as BattleState } from "../../core/battle/index.js";
import { cardForUnit } from "../../core/battle/deployment/index.js";
import { dp } from "../../core/battle/deployment/deck/card/index.js";

export type Operator = Unit &
    Classification<"OPERATOR"> &
    Vitality &
    Elemental &
    Offense &
    Blocker &
    Targetable &
    Layer &
    Hitbox &
    Facing &
    Occupancy &
    Range &
    Deployable & {
        readonly definition: { readonly baseDeploymentCost: number };
    };

export function resolveBaseDeploymentCost(battle: BattleState, unit: Unit): number {
    const card = cardForUnit(battle, ref(unit))?.get(battle);
    if (card !== undefined) {
        return dp.resolveBaseCost(card);
    }

    return "baseDeploymentCost" in unit.definition &&
        typeof unit.definition.baseDeploymentCost === "number"
        ? unit.definition.baseDeploymentCost
        : 0;
}
