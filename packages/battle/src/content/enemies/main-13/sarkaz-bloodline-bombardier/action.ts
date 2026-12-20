import { create, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { bombardment } from "./projectile.js";

export function createAttack(id: "attack" | "combat", parameters: Parameters) {
    return create<Host>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 57,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 30 }],
        },
        select: selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND", "AIR"]),
        onStart: faceTarget,
        output: bombardment(parameters),
    });
}
