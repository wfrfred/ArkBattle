import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, slot, targets } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Highmore } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Highmore>({
        ...slot,
        skill,
        normal: behavior<Highmore>(normalTiming),
        enhanced: {
            ...behavior<Highmore>(
                {
                    ...normalTiming,
                    triggers: [
                        { type: "RELEASE", offsetTicks: 15 },
                        { type: "RELEASE", offsetTicks: 16 },
                    ],
                },
                skill.scale,
            ),
            hasTarget: (battle, self) => targets(battle, self).length > 0,
        },
    });
}
