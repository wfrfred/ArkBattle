import * as actions from "../../../../core/unit/capability/action/index.js";
import { create } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike } from "../../common/attack.js";
import { sharePeriod, spendSp, selectMode } from "../../mechanics/pathfinder-shot.js";
import type { Parameters } from "./parameters.js";
import { shot } from "./projectile.js";
import { select } from "./targeting.js";
import type { PathfinderMessenger } from "./unit.js";

export function createAttacks(parameters: Parameters) {
    const melee = create<PathfinderMessenger>({
        ...blockerStrike("normal-attack", "ARTS", {
            durationTicks: 40,
            releaseTicks: 15,
            maxScale: 1,
        }),
        onStart: sharePeriod("headshot"),
        output: meleeOutput("ARTS"),
    });
    const headshot = create<PathfinderMessenger>({
        id: "headshot",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "ARTS",
        onStart: sharePeriod(melee.id),
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 12 }],
        },
        select: select(parameters.rangeRadius),
        onRelease: spendSp,
        output: shot(parameters),
    });

    return {
        engagementAttack: melee.id,
        definitions: [melee, headshot],
        select: selectMode(melee.id, headshot.id),
    } satisfies Pick<
        actions.CapabilityDefinition<PathfinderMessenger>,
        "engagementAttack" | "definitions" | "select"
    >;
}
