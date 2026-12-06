import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveCapacity } from "../../../../core/unit/capability/blocking/blocker/index.js";
import type { ScaledAttackTiming } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { createMeleeAttack } from "../../common/melee-attack.js";
import type { Operator } from "../../common/unit.js";
import { selectNormalMeleeTargets } from "../../common/targeting.js";

export function selectTargets(
    battle: BattleState,
    source: Operator,
    compare: ReturnType<typeof hatred> = (left, right) => left.ref.id - right.ref.id,
) {
    return selectNormalMeleeTargets(
        battle,
        source,
        source.range.tiles,
        Math.max(1, resolveCapacity(source.definition.blocker, source.blocker)),
        compare,
    );
}

export function createAttack(timing: ScaledAttackTiming) {
    return createMeleeAttack(timing, selectTargets);
}
