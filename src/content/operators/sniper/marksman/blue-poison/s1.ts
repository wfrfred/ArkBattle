import { roundHit, faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { targets } from "../targeting.js";
import { createLaunch, normal, normalTiming, slot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { BluePoison } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const enhanced = createLaunch(talent, skill.scale);

    return replacement.create<object, object, BluePoison>({
        ...slot,
        skill,
        normal: normal(createLaunch(talent, 1)),
        enhanced: {
            hasTarget: (battle, self) => targets(battle, self, 1).length > 0,
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets: targets(battle, host.get(battle)!, 2),
                    timing: { ...normalTiming, maxScale: null },
                    data: {},
                },
            }),
            onStart: faceTarget,
            output: (battle, host, self) =>
                enhanced(battle, host, self.state.round.targets, roundHit(self.state.round)),
        },
    });
}
