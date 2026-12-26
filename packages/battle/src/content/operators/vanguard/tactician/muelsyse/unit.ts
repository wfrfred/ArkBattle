import { initialCard } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createRallyCard, allSite, supplyHooks } from "../card.js";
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

export function createLoadout(parameters: Parameters): Loadout<Muelsyse["definition"]> {
    const { attributes, skill, flow } = parameters;
    const normal = createNormal();
    const program = selectSkill(skill);

    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "VANGUARD", sub: "TACTICIAN" }, parameters),
            action: {
                ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
                engagementAttack: null,
                definitions: [normal, program.attack, ...program.openings],
                select: (battle, self) => ({
                    state: battle,
                    value: [
                        self.skill.activation?.lifecycle === "ACTIVE"
                            ? program.attack.id
                            : normal.id,
                    ],
                }),
            },
            skill: { definition: program.definition },
            hooks: supplyHooks(tokenId)
                .merge(blockedDamage(parameters.blockedScale))
                .merge(erosionHooks(parameters.erosion)),
        },
        associatedCards: [
            initialCard({
                definition: createRallyCard(flow.attributes.redeployTime, allSite),
                unitDefinition: createFlow(parameters, program.support),
            }),
        ],
    };
}

export function create(parameters: Parameters): Muelsyse["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
