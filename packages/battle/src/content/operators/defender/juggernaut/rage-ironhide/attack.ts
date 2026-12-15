import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { createGroupAttack } from "../../../common/group-attack.js";

export function timing(durationTicks: number, releaseTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
        minScale: 0.1,
        maxScale: null,
    };
}

export function createNormal() {
    return createGroupAttack("normal-attack", timing(48, 17), hatred);
}
