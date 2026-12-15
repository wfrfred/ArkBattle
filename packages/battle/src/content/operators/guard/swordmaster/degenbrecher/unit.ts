import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { moduleHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { martialArts, newContract, passive } from "./talent.js";

export type Degenbrecher = Operator &
    Shifter &
    ActionCapability<Degenbrecher> &
    SkillCapability<Degenbrecher>;

export function create(parameters: Parameters): Degenbrecher["definition"] {
    const { attributes, skill, contract } = parameters;
    const base = {
        ...baseUnit(operatorId, { base: "GUARD", sub: "SWORDMASTER" }, parameters),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
    };
    const hooks = moduleHooks(parameters.module)
        .merge(martialArts(parameters))
        .merge(newContract(contract));
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            ...base,
            hooks: hooks.merge(selected.hooks),
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal(12, 20);
    const selected =
        skill.type === "S2"
            ? { ...createS2(skill), opening: null, hooks: Hooks.empty() }
            : createS3(skill);

    return {
        ...base,
        hooks: hooks.merge(selected.hooks),
        action: {
            ...period,
            engagementAttack: null,
            definitions: [
                normal,
                selected.cast,
                ...(selected.opening === null ? [] : [selected.opening]),
            ],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, passive(parameters.contract));
}
