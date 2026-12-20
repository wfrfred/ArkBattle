import {
    isStunned,
    isLevitated,
    isFrozen,
    isSleeping,
} from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { remove } from "../../../../../core/unit/index.js";
import { create, faceTarget } from "../../../../common/actions/attack.js";
import type { Host } from "../../../common/attack.js";
import { trackingOutput } from "../../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../../common/targeting.js";
import { attackFrames } from "./parameters.js";

export function createNormal(radius: number) {
    return create<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: attackFrames,
            triggers: [{ type: "RELEASE", offsetTicks: attackFrames }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(radius, ["GROUND", "AIR"]),
        output: trackingOutput(
            { id: "projectile_enemy_nhfly", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
            "PHYSICAL",
        ),
        onEnd(battle, host) {
            if (
                host.get(battle)?.lifecycle !== "ACTIVE" ||
                isLevitated(battle, host) ||
                isFrozen(battle, host) ||
                isStunned(battle, host) ||
                isSleeping(battle, host)
            ) {
                return battle;
            }

            return remove(battle, host, { reason: "DEATH", killer: host });
        },
    });
}
