import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";

const projectile = {
    id: "projectile_enemy_winbab",
    speedPerSecond: 10,
    lifetimeTicks: secondsToTicks(10),
};

export function createNormal(rangeRadius: number) {
    return createAttack<Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 35,
            triggers: [{ type: "RELEASE", offsetTicks: 11 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        output: trackingOutput(projectile, "PHYSICAL"),
    });
}
