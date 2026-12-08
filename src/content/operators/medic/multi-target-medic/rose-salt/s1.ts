import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, targets } from "../action.js";
import { slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { RoseSalt } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, RoseSalt>({
        ...slot,
        skill,
        normal: behavior<RoseSalt>(timing, 1),
        enhanced: {
            ...behavior<RoseSalt>(timing, skill.scale),
            hasTarget: (battle, self) => targets(battle, self).length > 0,
        },
    });
}
