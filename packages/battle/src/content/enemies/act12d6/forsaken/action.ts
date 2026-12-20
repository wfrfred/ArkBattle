import { secondsToTicks } from "../../../../core/tick.js";
import { create, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Forsaken } from "./unit.js";

export function createRanged(radius: number) {
    return create<Forsaken>({
        id: "ranged",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 47,
            triggers: [{ type: "RELEASE", offsetTicks: 25 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND"]),
        }),
        output: trackingOutput(
            { id: "projectile_enemy_axetro", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
            "PHYSICAL",
        ),
    });
}
