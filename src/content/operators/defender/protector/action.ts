import type { ScaledAttackTiming } from "../../../common/actions/attack.js";
import { createMeleeAttack } from "../../common/melee-attack.js";
import { selectNormalMeleeTargets } from "../../common/targeting.js";

export function normalAttack(timing: Pick<ScaledAttackTiming, "durationTicks" | "triggers">) {
    return createMeleeAttack(
        {
            type: "SCALED",
            beginTicks: 0,
            minScale: 0.1,
            maxScale: 2,
            ...timing,
        },
        (battle, self) => selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
    );
}
