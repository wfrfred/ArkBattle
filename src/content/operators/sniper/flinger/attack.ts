import {
    roundHit,
    create,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";
import type { Aftershocks, Attachment } from "./aftershock.js";
import { launcher } from "./tracking.js";
import { selectTargets } from "./targeting.js";

export function createNormal(
    projectileId: string,
    timing: ScaledAttackTiming,
    aftershocks: Aftershocks,
    attach?: Attachment,
) {
    const launch = launcher(projectileId, aftershocks, attach);

    return create<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing,
        onStart: faceTarget,
        select: (battle, source) => ({
            state: battle,
            value: selectTargets(battle, source.get(battle)!),
        }),
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
    });
}
