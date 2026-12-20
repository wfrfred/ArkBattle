import { create, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import type { Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";

export function createStrike(radius: number) {
    return create<Host>({
        id: "attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "MELEE",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 65,
            triggers: [{ type: "RELEASE", offsetTicks: 31 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND", "AIR"]),
        }),
        output: meleeOutput("PHYSICAL"),
    });
}
