import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { melee } from "../../../../common/targeting.js";
import { createMeleeAttack } from "../../../common/attack.js";
import type { WildMane } from "./unit.js";

export function select(battle: BattleState, host: Ref<WildMane>) {
    const source = host.get(battle)!;

    return {
        state: battle,
        value: melee(battle, source, resolveRange(source), 1),
    };
}

export function createNormal() {
    return createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: null,
        },
    });
}
