import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee } from "../../../../common/targeting.js";
import { normalSlot, punch } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Jackie>({
        ...normalSlot,
        skill,
        normal: punch(1, 22),
        enhanced: {
            ...punch(skill.attackScale, 22),
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
        },
    });
}
