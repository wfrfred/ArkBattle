import * as actions from "../../../../core/unit/capability/action/index.js";
import { create } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import { sharePeriod, spendSp, selectMode } from "../../mechanics/pathfinder-shot.js";
import type { Parameters } from "./parameters.js";
import { shot } from "./projectile.js";
import type { PathfinderBreaker } from "./unit.js";

export function createAttacks(parameters: Parameters) {
    const melee = create<PathfinderBreaker>({
        ...blockerStrike("normal-attack", "PHYSICAL", {
            durationTicks: 45,
            releaseTicks: 25,
            maxScale: 1,
        }),
        onStart: sharePeriod("headshot"),
        output: meleeOutput("PHYSICAL"),
    });
    const headshot = create<PathfinderBreaker>({
        id: "headshot",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        onStart: sharePeriod(melee.id),
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 75,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 40 }],
        },
        select: selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND"]),
        onRelease: spendSp,
        output: shot(parameters),
    });

    return {
        engagementAttack: melee.id,
        definitions: [melee, headshot],
        select: selectMode(melee.id, headshot.id),
    } satisfies Pick<
        actions.CapabilityDefinition<PathfinderBreaker>,
        "engagementAttack" | "definitions" | "select"
    >;
}
