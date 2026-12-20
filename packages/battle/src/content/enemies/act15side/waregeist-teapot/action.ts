import { secondsToTicks } from "../../../../core/tick.js";
import { create, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

export function createAttack({ rangeRadius }: Parameters) {
    const projectile = {
        id: "projectile_enemy_sfhu",
        speedPerSecond: 5,
        lifetimeTicks: secondsToTicks(10),
    };

    return create<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 22 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output: trackingOutput(projectile, "ARTS"),
    });
}
