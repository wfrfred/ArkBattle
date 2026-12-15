import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { timing } from "./action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2/index.js";
import { createS3 } from "./s3.js";
import { talents } from "./talent.js";

export type Astgenne = Operator & Shifter & ActionCapability<Astgenne> & SkillCapability<Astgenne>;

function combat({
    attributes,
    skill,
    slowTicks,
}: Parameters): Pick<Astgenne["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normalTiming = timing(57, 21);
    if (skill.type === "S2") {
        const replacement = createS2(skill, normalTiming, slowTicks);

        return {
            action: { engagementAttack: null, ...period, definitions: [replacement.action] },
            skill: { definition: replacement.skill },
        };
    }

    const normal = createNormal("projectile_chr_halo2", normalTiming, slowTicks);
    const mode =
        skill.type === "S1"
            ? createS1(skill, slowTicks, normal.id)
            : createS3(skill, slowTicks, normal.id);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: mode.opening ? [normal, mode.attack, mode.opening] : [normal, mode.attack],
            select: (state, self) => ({
                state,
                value: [self.skill.activation === null ? normal.id : mode.attack.id],
            }),
        },
        skill: { definition: mode.skill },
    };
}

export function create(parameters: Parameters): Astgenne["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "DECEL_BINDER" }, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        ...combat(parameters),
        hooks: talents(parameters),
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, null);
}
