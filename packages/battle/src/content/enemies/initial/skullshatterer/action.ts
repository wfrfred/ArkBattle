import { create, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { grenade } from "./projectile.js";

export function createRanged({ rangeRadius, defensePenalty }: Parameters) {
    return create<Host>({
        id: "ranged",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 33,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, rangeRadius, ["GROUND"]),
        }),
        output: grenade(defensePenalty),
    });
}
