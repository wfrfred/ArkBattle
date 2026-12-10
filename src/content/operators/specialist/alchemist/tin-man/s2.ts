import type * as actions from "../../../../../core/unit/capability/action/index.js";
import { createManualThrow } from "../manual-throw.js";
import { timing } from "./attack.js";
import { createS2Field } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Tinman } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    return createManualThrow<Tinman>(
        skill,
        normal,
        {
            id: "tin-man/cast-s2",
            faceDestination: false,
            timing: { ...timing, triggers: [{ type: "RELEASE", offsetTicks: 17 }] },
        },
        createS2Field(skill, talent),
    );
}
