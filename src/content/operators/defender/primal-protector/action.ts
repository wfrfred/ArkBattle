import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveCapacity } from "../../../../core/unit/capability/blocking/blocker/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function selectTarget(battle: BattleState, self: Operator) {
    return melee(battle, self, resolveRange(self), 1);
}

export function selectTargets(battle: BattleState, self: Operator) {
    return melee(
        battle,
        self,
        resolveRange(self),
        Math.max(1, resolveCapacity(self.definition.blocker, self.blocker)),
    );
}
