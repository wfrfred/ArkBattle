import type * as actions from "../../../../../core/unit/capability/action/index.js";
import { installContact } from "../alchemy-unit.js";
import { createThrow, slowingDot } from "./field.js";
import type { Parameters } from "./parameters.js";
import { talentContacts } from "./talent.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    return createThrow(
        skill,
        normal,
        "projectile_chr_hbound_s1",
        (battle, field, target) =>
            installContact(
                battle,
                field,
                target,
                slowingDot(
                    "homebound/dot",
                    field.state.attack * skill.damageScale,
                    skill.intervalTicks,
                    skill.moveSpeed,
                ),
            ),
        ...talentContacts(talent),
    );
}
