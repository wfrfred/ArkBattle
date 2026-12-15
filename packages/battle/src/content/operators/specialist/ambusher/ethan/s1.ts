import { create as poison } from "../../../../common/effects/poison.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";

import { createNormal, type Attachment } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { bindAttachment } from "./talent.js";
import type { Ethan } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const toxin = poison("ethan/poison", skill.poisonDamage, skill.poisonTicks);
    const attach: Attachment = (battle, source, target) => toxin(battle, ref(source), target);
    const attachments = talent === null ? [attach] : [attach, bindAttachment(talent)];
    const passive: SkillDefinition<object, object, Ethan> = {
        id: skill.id,
        sp: null,
        activation: null,
        initialize: (battle) => ({ state: battle, value: {} }),
    };

    return { action: createNormal(attachments), skill: passive };
}
