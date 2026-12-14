import { create, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { selectTargets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { launcher } from "./tracking.js";
import type { Greyy2 } from "./unit.js";

export function createNormal(parameters: Parameters) {
    const launch = launcher(parameters);

    return create<Greyy2>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        onStart: faceTarget,
        select: (battle, source) => ({
            state: battle,
            value: selectTargets(battle, source.get(battle)!),
        }),
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
    });
}
