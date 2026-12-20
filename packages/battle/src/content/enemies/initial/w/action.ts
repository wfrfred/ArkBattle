import { secondsToTicks } from "../../../../core/tick.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";

export function createNormal(rangeRadius: number) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 39,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output: trackingOutput(
            { id: "projectile_enemy_cqbw", speedPerSecond: 5, lifetimeTicks: secondsToTicks(10) },
            "PHYSICAL",
        ),
    });
}
