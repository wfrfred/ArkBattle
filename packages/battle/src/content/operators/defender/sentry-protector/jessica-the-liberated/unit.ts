import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { reveal, extendRange } from "../module.js";
import { shot, timing } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { shieldCard } from "./summons/card.js";

export type Jessica = Operator & ActionCapability<Jessica> & SkillCapability<Jessica>;

export function createLoadout(parameters: Parameters): Loadout<Jessica["definition"]> {
    const { attributes, skill } = parameters;
    const normal = createNormal(shot("projectile_chr_jesca2"), timing(36, 2));
    const base = baseUnit(operatorId, { base: "DEFENDER", sub: "SENTRY_PROTECTOR" }, parameters);
    const hooks = reveal(parameters.reveal).merge(extendRange(parameters.forward));
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S3") {
        const programs = createS3(skill, normal.id);

        return {
            associatedCards: [shieldCard(parameters.shield, programs.bonus)],
            unitDefinition: {
                ...base,
                hooks,
                action: {
                    ...action,
                    definitions: [normal, programs.opening, programs.attack, programs.bomb],
                    select: programs.select,
                },
                skill: { definition: programs.skill },
            },
        };
    }

    const programs = skill.type === "S1" ? createS1(skill, normal.id) : createS2(skill, normal.id);

    return {
        associatedCards: [shieldCard(parameters.shield, programs.bonus)],
        unitDefinition: {
            ...base,
            hooks,
            action: {
                ...action,
                definitions: [normal, programs.opening, programs.attack],
                select: (battle, self) => ({
                    state: battle,
                    value: [
                        self.skill.activation?.lifecycle === "ACTIVE"
                            ? programs.attack.id
                            : normal.id,
                    ],
                }),
            },
            skill: { definition: programs.skill },
        },
    };
}

export function create(parameters: Parameters): Jessica["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
