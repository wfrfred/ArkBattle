import { initialCard } from "../../../../../core/battle/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createRallyCard, lowlandSite, supplyHooks } from "../card.js";
import { blockedDamage } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, tokenId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createCarUnit } from "./summons/unit.js";

export type Mitm = Operator & ActionCapability<Mitm> & SkillCapability<Mitm>;

function combat(parameters: Parameters): Pick<Mitm["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal();
    if (skill.type === "S1") {
        const program = createS1(skill, normal.id);

        return {
            action: {
                ...period,
                engagementAttack: null,
                definitions: [normal, program.cast],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition: program.skill },
        };
    }

    const program = createS2(skill, parameters.car.liveBlock, normal.id);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, program.opening, program.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? program.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: program.skill },
    };
}

export function createLoadout(parameters: Parameters): Loadout<Mitm["definition"]> {
    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "VANGUARD", sub: "TACTICIAN" }, parameters),
            ...combat(parameters),
            hooks: supplyHooks(tokenId).merge(blockedDamage(parameters.blockedScale)),
        },
        associatedCards: [
            initialCard({
                definition: createRallyCard(parameters.car.attributes.redeployTime, lowlandSite),
                unitDefinition: createCarUnit(parameters.car),
            }),
        ],
    };
}

export function create(parameters: Parameters): Mitm["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
