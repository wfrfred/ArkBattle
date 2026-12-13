import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackSpeedUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { eliteHitSp } from "../module.js";
import { createAttack } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { absorption } from "./talent.js";

export type Amiya = Operator & ActionCapability<Amiya> & SkillCapability<Amiya>;

function combat({ attributes, skill }: Parameters): Pick<Amiya["definition"], "action" | "skill"> {
    const normal = createAttack("NORMAL");
    const action = {
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
        engagementAttack: null,
    };
    if (skill.type === "S1") {
        return {
            action: { ...action, definitions: [normal] },
            skill: { definition: createAttackSpeedUp(skill) },
        };
    }

    const mode = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);

    return {
        action: {
            ...action,
            definitions: [normal, mode.attack],
            select(battle, self) {
                const active = self.skill.activation;
                if (active === null) {
                    return { state: battle, value: [normal.id] };
                }

                return {
                    state: battle,
                    value:
                        battle.tick - active.startedAtTick < skill.beginTicks
                            ? []
                            : [mode.attack.id],
                };
            },
        },
        skill: { definition: mode.definition },
    };
}

export function create(parameters: Parameters) {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "CORE_CASTER" }, parameters),
        ...combat(parameters),
        hooks: absorption(parameters.absorption).merge(eliteHitSp(parameters.eliteHitSp)),
    } satisfies Amiya["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
