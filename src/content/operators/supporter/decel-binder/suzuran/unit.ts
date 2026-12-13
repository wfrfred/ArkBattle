import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { recoverySpeed } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { hooks } from "./talent.js";

export type Suzuran = Operator & ActionCapability<Suzuran> & SkillCapability<Suzuran>;

function combat({
    skill,
    attributes,
    slowTicks,
    prison,
}: Parameters): Pick<Suzuran["definition"], "action" | "skill"> {
    const attack = createNormal(
        "projectile_chr_lisa",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 43,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
        slowTicks,
    );
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    switch (skill.type) {
        case "S1":
            return {
                action: { ...action, definitions: [attack] },
                skill: { definition: createQuickAttack(skill, "AUTO") },
            };

        case "S2": {
            const dance = createS2(skill, slowTicks, attack);

            return {
                action: {
                    ...action,
                    definitions: [attack, dance.attack],
                    select: (state, self) => ({
                        state,
                        value: self.skill.activation === null ? [attack.id] : [dance.attack.id],
                    }),
                },
                skill: { definition: dance.skill },
            };
        }

        case "S3":
            return {
                action: {
                    ...action,
                    definitions: [attack],
                    select: (state, self) => ({
                        state,
                        value: self.skill.activation === null ? [attack.id] : [],
                    }),
                },
                skill: { definition: createS3(skill, prison, attack) },
            };
    }
}
export function create(parameters: Parameters): Suzuran["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "DECEL_BINDER" }, parameters),
        ...combat(parameters),
        hooks: hooks(parameters).merge(
            recoverySpeed(parameters.recoverySpeed, parameters.recoveryRange),
        ),
    };
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
