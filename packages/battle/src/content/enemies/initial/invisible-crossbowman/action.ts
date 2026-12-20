import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";

const arrow = {
    id: "projectile_crossbow_big",
    speedPerSecond: 10,
    lifetimeTicks: secondsToTicks(5),
};

export function createRanged(rangeRadius: number) {
    return createAttack<Sided & Offense>({
        id: "ranged",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const source = host.get(battle);

            return {
                state: battle,
                value:
                    source === undefined
                        ? []
                        : selectRangedTarget(battle, source, rangeRadius, ["GROUND"]),
            };
        },
        output: trackingOutput(arrow, "PHYSICAL"),
    });
}
