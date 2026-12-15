import type { State as BattleState } from "../../../../core/battle/index.js";
import type { ScaledAttackTiming } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { createGroupAttack, selectByBlockCapacity } from "../../common/group-attack.js";
import type { Operator } from "../../common/unit.js";

export function selectTargets(battle: BattleState, source: Operator) {
    return selectByBlockCapacity(battle, source, hatred(battle));
}

export function createAttack(id: string, timing: ScaledAttackTiming) {
    return createGroupAttack(id, timing, hatred);
}

export function createNormal(timing: ScaledAttackTiming) {
    return createAttack("normal-attack", timing);
}
