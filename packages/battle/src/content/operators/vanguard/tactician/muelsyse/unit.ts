import { secondsToTicks } from "../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { allSite, supplyHooks } from "../card.js";
import { blockedDamage } from "../trait.js";
import { createNormal } from "./attack.js";
import { erosionHooks } from "./erosion.js";
import { operatorId, tokenId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createFlow } from "./summons/unit.js";

export { createRosterEffects } from "./talent.js";

export type Muelsyse = Operator & ActionCapability<Muelsyse> & SkillCapability<Muelsyse>;

function selectSkill(skill: Parameters["skill"]) {
    switch (skill.type) {
        case "S1":
            return createS1(skill);

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill);
    }
}

export function create(parameters: Parameters): Muelsyse["definition"] {
    const { attributes, skill, flow } = parameters;
    const normal = createNormal();
    const program = selectSkill(skill);

    return {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "TACTICIAN" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal, program.attack, ...program.openings],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? program.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: program.definition },
        hooks: supplyHooks(
            tokenId,
            secondsToTicks(flow.attributes.redeployTime),
            (owner) => createFlow(owner, parameters, program.support),
            allSite,
        )
            .merge(blockedDamage(parameters.blockedScale))
            .merge(erosionHooks(parameters.erosion)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
