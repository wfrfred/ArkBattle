import { sourceOutput } from "../../../../../core/battle/resource/hp/healing/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { beforeRedeploy } from "../../../../../core/unit/capability/deployable/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { placement, transfer } from "./s3/movement.js";
import { reconstructionCard, supply } from "./summons/card.js";
import { tacticalCoordination } from "./talent.js";

export type Mon3tr = Operator & ActionCapability<Mon3tr> & SkillCapability<Mon3tr>;

function combat(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters, skill);

        case "S2":
            return createS2(parameters, skill);

        case "S3":
            return createS3(parameters, skill);
    }
}

export function createLoadout(parameters: Parameters): Loadout<Mon3tr["definition"]> {
    const { attributes, skill, speed, reconstruction } = parameters;
    const selected = combat(parameters);
    const base = baseUnit(operatorId, { base: "MEDIC", sub: "CHAIN_MEDIC" }, parameters);
    let hooks = supply(reconstruction);
    if (skill.type === "S3") {
        hooks = hooks.set(beforeRedeploy, transfer);
    }

    return {
        associatedCards: [reconstructionCard(reconstruction)],
        unitDefinition: {
            ...base,
            deployable:
                skill.type === "S3"
                    ? {
                          ...base.deployable,
                          placementRestrictions: [
                              {
                                  id: "mon3tr/meltdown",
                                  group: null,
                                  value: placement(parameters.position),
                              },
                          ],
                      }
                    : base.deployable,
            hooks: speed
                ? hooks.set(
                      sourceOutput,
                      tacticalCoordination(speed, skill.type === "S2" ? skill.talentScale : 1),
                  )
                : hooks,
            action: {
                engagementAttack: null,
                ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
                ...selected.action,
            },
            skill: { definition: selected.skill },
        },
    };
}

export function create(parameters: Parameters): Mon3tr["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime });
}
