import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createMeleeAttack } from "../../../common/melee-attack.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as skill from "./skill.js";
import * as talent from "./talent.js";

export type Branch = Operator & ActionCapability<Branch> & SkillCapability<Branch>;

export function create(parameters: Parameters) {
    const { attributes } = parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 46,
            releaseTicks: 22,
            minScale: 0.1,
            maxScale: 2,
        },
        (battle, self) => selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
    );

    return {
        ...baseUnit(
            operatorId,
            { profession: "DEFENDER", subProfession: "JUGGERNAUT" },
            parameters,
        ),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: skill.create(parameters.skill) },
        hooks: trait.hooks().merge(talent.hooks(parameters.recoveryRatio)),
    } satisfies Branch["definition"];
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "MELEE" });
}
