import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { swimming } from "./talent.js";

export function createNormal(parameters: Parameters) {
    const select = selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND"]);

    return createPrepared<object, object, Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const targets = select(battle, host);
            const underwater = swimming(targets.state, host);

            return {
                state: targets.state,
                value: {
                    targets: targets.value,
                    hitType: "PHYSICAL",
                    data: {},
                    variant: underwater ? "UNDERWATER" : "SURFACED",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: underwater ? 29 : 25,
                        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        output: trackingOutput(
            { id: "projectile_enemy_divman", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
            "PHYSICAL",
        ),
    });
}
