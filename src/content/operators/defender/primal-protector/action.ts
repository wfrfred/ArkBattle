import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveCapacity } from "../../../../core/unit/capability/blocking/blocker/index.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function selectTarget(battle: BattleState, self: Operator) {
    return selectNormalMeleeTargets(battle, self, self.range.tiles, 1);
}

export function selectTargets(battle: BattleState, self: Operator) {
    return selectNormalMeleeTargets(
        battle,
        self,
        self.range.tiles,
        Math.max(1, resolveCapacity(self.definition.blocker, self.blocker)),
    );
}
