import type { State as BattleState } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import { reinforcements } from "../../owner.js";
import { isRallyPoint } from "../../rally-point.js";

export function mainCar(battle: BattleState, host: Ref<Unit>) {
    return reinforcements(battle, host)
        .filter(isRallyPoint)
        .map(ref)
        .find(() => true);
}
