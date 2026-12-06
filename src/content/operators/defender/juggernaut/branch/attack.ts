import * as timing from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/melee-attack.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";

export const attackTiming = (
    durationTicks: number,
    releaseTicks: number,
): timing.ScaledAttackTiming => ({
    type: "SCALED",
    beginTicks: 0,
    durationTicks,
    triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
    minScale: 0.1,
    maxScale: 1,
});

export function createNormal() {
    return createMeleeAttack(attackTiming(46, 22), (battle, unit) =>
        selectNormalMeleeTargets(battle, unit, unit.range.tiles, 1),
    );
}
