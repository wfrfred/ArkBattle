import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as session from "../../../../common/actions/session.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { candidates } from "../attack.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { talents, type Talents } from "./talent.js";

export type Toska = Operator & ActionCapability<Toska> & SkillCapability<Toska>;

function combat(skill: Parameters["skill"], talents: Talents) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, talents);

        case "S2":
            return createS2(skill, talents);

        case "S3":
            return createS3(skill, talents);
    }
}

export function create(parameters: Parameters): Toska["definition"] {
    const { attributes } = parameters;
    const normal = createNormal(parameters.imprint);
    const selected = combat(parameters.skill, talents(parameters));

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "SUPPORTIVE_RANGER" }, parameters),
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal, ...selected.actions],
            select(battle, self) {
                const active = self.skill.activation;

                return session.select(
                    battle,
                    self,
                    normal,
                    active === null && candidates(battle, self).some(() => true),
                    active?.lifecycle === "ACTIVE" ? selected.active : [],
                );
            },
        },
        skill: { definition: selected.definition },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
