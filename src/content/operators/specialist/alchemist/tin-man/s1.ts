import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { prepare, slot, targets, type ThrowSample } from "../attack.js";
import { normal, timing } from "./attack.js";
import { createS1Field } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Tinman } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const launch = createS1Field(skill, talent);

    return replacement.create<object, ThrowSample, Tinman>({
        ...slot,
        skill,
        normal: normal<replacement.Round<ThrowSample>>(),
        enhanced: {
            hasTarget: (battle, unit) => targets(battle, unit, true).length > 0,
            prepare: (battle, host) =>
                prepare(
                    battle,
                    host.get(battle)!,
                    true,
                    {
                        ...timing,
                        triggers: [{ type: "RELEASE", offsetTicks: 18 }],
                    },
                    null,
                ),
            onStart: faceTarget,
            output(battle, host, self) {
                const { destination } = self.state.round.data;
                const point = self.state.round.targets[0].get(battle)?.position ?? destination;

                return launch(battle, host, point, resolveAttack(battle, host.get(battle)!)).state;
            },
        },
    });
}
