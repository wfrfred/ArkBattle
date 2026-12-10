import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedAttributes } from "../trait.js";
import { createAttack } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { talentHooks } from "./talent.js";

export type Poncirus = Operator & ActionCapability<Poncirus> & SkillCapability<Poncirus>;

export function create(parameters: Parameters): Poncirus["definition"] {
    const { attributes, skill, module, talent } = parameters;
    const normal = createAttack("normal-attack");
    const special = createAttack("poncirus/skill-attack");
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    return {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "PIONEER" }, parameters),
        action:
            skill.type === "S1"
                ? { ...action, definitions: [normal] }
                : {
                      ...action,
                      definitions: [normal, special],
                      select: (battle, self) => ({
                          state: battle,
                          value: [
                              self.skill.activation?.lifecycle === "ACTIVE"
                                  ? special.id
                                  : normal.id,
                          ],
                      }),
                  },
        skill: {
            definition:
                skill.type === "S1" ? createS1(skill) : createS2(skill, normal.id, special.id),
        },
        hooks: talentHooks(talent).merge(
            module === null ? Hooks.empty() : blockedAttributes(module.attack, module.defense),
        ),
    } satisfies Poncirus["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
