import type { State as BattleState } from "../../../../core/battle/index.js";
import type { ScaledAttackTiming } from "../../../common/actions/attack.js";
import type { hatred } from "../../../common/targeting.js";
import { createGroupAttack, selectByBlockCapacity } from "../../common/group-attack.js";
import type { Operator } from "../../common/unit.js";

const byCreation: ReturnType<typeof hatred> = (left, right) => left.ref.id - right.ref.id;

export function selectTargets(battle: BattleState, source: Operator, compare = byCreation) {
    return selectByBlockCapacity(battle, source, compare);
}

export function createNormal(timing: ScaledAttackTiming) {
    return createGroupAttack("normal-attack", timing, () => byCreation);
}
