import type { AttackSpeedTiming } from "../../../common/actions/timing.js";
import { createMeleeAttack } from "../../common/melee-attack.js";
import { selectNormalMeleeTargets } from "../../common/targeting.js";

export function normalAttack(timing: Pick<AttackSpeedTiming, "durationTicks" | "releaseTicks">) {
    return createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            minScale: 0.1,
            maxScale: 2,
            ...timing,
        },
        (battle, self) => selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
    );
}
