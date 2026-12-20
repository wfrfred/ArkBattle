import { secondsToTicks } from "../../../../core/tick.js";
import { create, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";

export function casterAttack(radius: number) {
    return create<Host>({
        id: "caster",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 50,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(state, host) {
            const self = host.get(state);

            return {
                state,
                value:
                    self === undefined ? [] : selectRangedTarget(state, self, radius, ["GROUND"]),
            };
        },
        output: trackingOutput(
            {
                id: "projectile_enemy_mpplai",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(10),
            },
            "ARTS",
        ),
    });
}
