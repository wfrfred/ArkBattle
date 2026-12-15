import type { State as BattleState } from "../../../core/battle/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { topK } from "../../../core/common/collection/order.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Type as LayerType } from "../../../core/unit/capability/layer/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";
import type { AttackDefinition } from "../../common/actions/attack.js";
import { hatred } from "../../common/targeting.js";

export function selectBlocker(battle: BattleState, self: Unit & Sided & Blockable) {
    const target = self.blockable.relation?.blocker.get(battle);
    if (target === undefined) {
        return [];
    }

    const eligible = targeting.damage(self, () => true)(battle);

    return eligible(target) ? [ref(target)] : [];
}

export function selectRangedTarget(
    battle: BattleState,
    self: Unit & Sided,
    radius: number,
    layers: readonly LayerType[],
) {
    const candidates = all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(layers))
        .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(candidates, 1, hatred(battle)).map(ref);
}

export function selectBlockerOrRangedTarget(
    radius: number,
    layers: readonly LayerType[],
): AttackDefinition<Sided & Blockable>["select"] {
    return (battle, host) => {
        const self = host.get(battle);
        if (self === undefined) {
            return { state: battle, value: [] };
        }

        return {
            state: battle,
            value:
                self.blockable.relation === null
                    ? selectRangedTarget(battle, self, radius, layers)
                    : selectBlocker(battle, self),
        };
    };
}
