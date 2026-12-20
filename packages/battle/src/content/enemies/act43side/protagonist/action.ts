import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { neuralShot } from "./projectile.js";

export function createNormal({ rangeRadius, epDamageRatio }: Parameters) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]);

    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 55,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
        },
        select,
        output: neuralShot(epDamageRatio, select),
    });
}
