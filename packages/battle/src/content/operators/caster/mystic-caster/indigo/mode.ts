import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Indigo } from "./unit.js";

import type { Change } from "../../../../../core/unit/change.js";

export function modeChange(enter: Change<Indigo>, leave: (unit: Indigo) => Change<Indigo>) {
    function switchMode(
        battle: BattleState,
        host: Ref<Indigo>,
        activation: skills.ActivationRef | null,
    ) {
        battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
        const current = host.get(battle);
        if (
            current === undefined ||
            (activation !== null &&
                (current.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE"))
        ) {
            return battle;
        }

        battle = update(battle, host, activation === null ? leave(current) : enter);

        const unit = host.get(battle);
        if (unit !== undefined) {
            for (const action of unit.action.actions.values()) {
                battle = actions.clearCooldown(battle, ref(action));
            }
        }

        return battle;
    }

    return switchMode;
}
