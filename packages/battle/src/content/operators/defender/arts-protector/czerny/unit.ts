import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createMeleeAttack } from "../attack.js";
import { createModuleReflection } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { talentHooks } from "./talent.js";

export type Czerny = Operator & ActionCapability<Czerny> & SkillCapability<Czerny>;

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0.1,
    maxScale: null,
};

export function create(parameters: Parameters): Czerny["definition"] {
    const { attributes, skill, moduleScale } = parameters;
    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing,
        additionalArtsScale: null,
    });
    const special = createMeleeAttack({
        id: "czerny/skill-attack",
        damageType: "ARTS",
        timing,
        additionalArtsScale: moduleScale,
    });
    const reflection = createModuleReflection(moduleScale);
    const base = {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "ARTS_PROTECTOR" }, parameters),
        hooks: talentHooks(parameters.talent),
    };
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        return {
            ...base,
            action: {
                ...action,
                definitions: [normal, special],
                select: (battle, self) => ({
                    state: battle,
                    value: [self.skill.activation?.lifecycle === "ACTIVE" ? special.id : normal.id],
                }),
            },
            skill: { definition: createS1(skill, reflection, normal.id, special.id) },
        };
    }

    const selected = createS2(skill, reflection, moduleScale, normal.id, special.id);

    return {
        ...base,
        ...mode<Czerny>((battle, self) => {
            const active = self.skill.activation;

            return active?.lifecycle === "ACTIVE" &&
                battle.tick - active.startedAtTick >= skill.finalDelay
                ? "Empty"
                : null;
        }),
        action: {
            ...action,
            definitions: [normal, special, selected.final],
            select: selected.select,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
