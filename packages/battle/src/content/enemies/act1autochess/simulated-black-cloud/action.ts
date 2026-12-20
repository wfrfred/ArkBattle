import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

export function createNormal(id: string, { rangeRadius }: Parameters) {
    const projectile = {
        id: "projectile_enemy_acfort",
        speedPerSecond: 10,
        lifetimeTicks: secondsToTicks(10),
    };

    return createAttack<Sided & Offense & Blockable>({
        id,
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 55,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        output: trackingOutput(projectile, "PHYSICAL"),
    });
}
