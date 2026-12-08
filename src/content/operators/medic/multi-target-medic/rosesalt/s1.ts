import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, targets } from "../action.js";
import { slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Rosesalt } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Rosesalt>({
        ...slot,
        skill,
        normal: behavior<Rosesalt>(timing, 1),
        enhanced: {
            ...behavior<Rosesalt>(timing, skill.scale),
            hasTarget: (battle, self) => targets(battle, self).length > 0,
        },
    });
}
