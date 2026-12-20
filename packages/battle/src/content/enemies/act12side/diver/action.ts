import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { swimming } from "./talent.js";

export function createNormal(parameters: Parameters) {
    return createAttack<Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: (battle, host) => ({
            type: "SCALED",
            beginTicks: 0,
            durationTicks: swimming(battle, host) ? 29 : 25,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        }),
        select: selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND"]),
        output: trackingOutput(
            { id: "projectile_enemy_divman", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
            "PHYSICAL",
        ),
    });
}
