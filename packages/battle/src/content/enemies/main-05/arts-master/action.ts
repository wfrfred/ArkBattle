import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import { advancedId, type Parameters } from "./parameters.js";

export function createNormal({ id, rangeRadius }: Parameters) {
    const projectile = {
        id: id === advancedId ? "projectile_lazerd_2" : "projectile_lazerd",
        speedPerSecond: 15,
        lifetimeTicks: secondsToTicks(10),
    };

    return createAttack<Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 17,
            triggers: [{ type: "RELEASE", offsetTicks: 7 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        output: trackingOutput(projectile, "ARTS"),
    });
}
