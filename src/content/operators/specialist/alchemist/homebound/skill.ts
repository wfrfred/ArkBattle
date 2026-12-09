import type * as actions from "../../../../../core/unit/capability/action/index.js";
import { createManualThrow } from "../manual-throw.js";
import { createField } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Homebound } from "./unit.js";

export function createSkill(
    skill: Parameters["skill"],
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    return createManualThrow<Homebound>(
        skill,
        normal,
        {
            id: "homebound/cast",
            faceDestination: true,
            timing: {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 40,
                triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                minScale: 0.1,
                maxScale: 1,
            },
        },
        createField(skill, talent),
    );
}
