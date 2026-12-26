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
import { createS3 } from "./s3.js";
import type { WolfAttack } from "./summons/attack.js";
import { createPack, type Pack } from "./summons/pack.js";
import { createWolf } from "./summons/unit.js";
import { instinctHooks } from "./talent.js";

export type Vigil = Operator & ActionCapability<Vigil> & SkillCapability<Vigil>;

function combat(
    { attributes, skill }: Parameters,
    pack: Pack,
): Pick<Vigil["definition"], "action" | "skill"> & {
    readonly wolfAttack: WolfAttack;
} {
    const normal = createNormal();
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S3") {
        const { opening, volley, definition, wolfAttack } = createS3(skill);

        return {
            action: {
                ...period,
                engagementAttack: null,
                definitions: [normal.attack, opening, volley],
                select(battle, self) {
                    const active = self.skill.activation?.lifecycle === "ACTIVE";

                    return normal.select(battle, self, active ? [volley.id] : null);
                },
            },
            skill: { definition },
            wolfAttack,
        };
    }

    const program =
        skill.type === "S1" ? { ...createS1(skill, pack), wolfAttack: {} } : createS2(skill);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal.attack, program.cast],
            select: (battle, self) =>
                normal.select(battle, self, self.skill.activation === null ? null : []),
        },
        skill: { definition: program.definition },
        wolfAttack: program.wolfAttack,
    };
}

export function createLoadout(parameters: Parameters): Loadout<Vigil["definition"]> {
    const { wolf } = parameters;
    const pack = createPack(wolf);
    const { action, skill, wolfAttack } = combat(parameters, pack);

    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "VANGUARD", sub: "TACTICIAN" }, parameters),
            action,
            skill,
            hooks: supplyHooks(tokenId)
                .merge(blockedDamage(parameters.blockedScale))
                .merge(instinctHooks(parameters.instincts)),
        },
        associatedCards: [
            initialCard({
                definition: createRallyCard(wolf.attributes.redeployTime, lowlandSite),
                unitDefinition: createWolf(wolf, pack, wolfAttack),
            }),
        ],
    };
}

export function create(parameters: Parameters): Vigil["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
