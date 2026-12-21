import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { directAttack, normalTiming, artsHit } from "../attack.js";
import { NORMAL_SPLASH_RADIUS, selectPrimary } from "../targeting.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2/index.js";
import { bornInWinter } from "./talent.js";

export type Santalla = Operator & ActionCapability<Santalla> & SkillCapability<Santalla>;

function createNormal() {
    return createPrepared(
        directAttack<Santalla>(
            normalTiming,
            NORMAL_SPLASH_RADIUS,
            selectPrimary,
            "HATRED",
            (battle, host, execution, target, hit) =>
                artsHit(battle, host, execution, target, 1, hit),
        ),
    );
}

export function create(parameters: Parameters): Santalla["definition"] {
    const { attributes, skill, talent } = parameters;
    const base = {
        ...baseUnit(operatorId, { base: "CASTER", sub: "SPLASH_CASTER" }, parameters),
        hooks: bornInWinter(talent),
    };
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const normal = createNormal();
    if (skill.type === "S1") {
        return {
            ...base,
            action: { ...period, definitions: [normal] },
            skill: { definition: createQuickAttack(skill) },
        };
    }

    const mode = createS2(skill, normal.id);

    return {
        ...base,
        action: {
            ...period,
            definitions: [normal, mode.action],
            select: (state, self) => ({
                state,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? mode.action.id : normal.id],
            }),
        },
        skill: { definition: mode.definition },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
