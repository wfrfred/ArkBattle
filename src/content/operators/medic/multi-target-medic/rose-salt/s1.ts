import * as replacement from "../../../../common/actions/replacement.js";
import { slot, behavior, targets } from "../../direct-healing.js";
import { baseLimit } from "../module.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { RoseSalt } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, RoseSalt>({
        ...slot,
        skill,
        normal: behavior<RoseSalt>(timing, 1, baseLimit),
        enhanced: {
            ...behavior<RoseSalt>(timing, skill.scale, baseLimit),
            hasTarget: (battle, self) => targets(battle, self, baseLimit).length > 0,
        },
    });
}
