import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as session from "../../../../common/actions/session.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { available, createNormal, type Normal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { hooks } from "./talent.js";

export type Lemuen = Operator & ActionCapability<Lemuen> & SkillCapability<Lemuen>;

function combat(skill: Parameters["skill"], normal: Normal) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, normal);

        case "S2":
            return createS2(skill, normal);

        case "S3":
            return createS3(skill, normal);
    }
}

export function create(parameters: Parameters): Lemuen["definition"] {
    const normal = createNormal(parameters.recovery);
    const { attributes, skill } = parameters;
    const active = combat(skill, normal);

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "DEADEYE" }, parameters),
        ...mode<Lemuen>((_battle, self) =>
            "closing" in active && self.action.actions.get(active.closing)!.state.closing
                ? "S3_End"
                : null,
        ),
        hooks: hooks(parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal, ...active.actions],
            select(battle, self) {
                const selected = active.select(battle, self);
                battle = selected.state;

                return session.select(
                    battle,
                    self,
                    normal,
                    selected.value === null && available(battle, self).some(() => true),
                    selected.value ?? [],
                );
            },
        },
        skill: { definition: active.definition },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
