import { secondsToTicks } from "../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { allSite, supplyHooks } from "../card.js";
import { blockedDamage } from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, tokenId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createCenter, isFriend, type OnMark } from "./summons/unit.js";

export { createRosterEffects } from "./talent.js";

export type Closure = Operator & ActionCapability<Closure> & SkillCapability<Closure>;

export function create(parameters: Parameters): Closure["definition"] {
    const { skill, center, attributes } = parameters;
    const normal = createNormal();
    const unit = baseUnit(operatorId, { base: "VANGUARD", sub: "TACTICIAN" }, parameters);
    const action = {
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
        engagementAttack: null,
    };

    function hooks(onMark?: OnMark) {
        return supplyHooks(
            tokenId,
            secondsToTicks(center.attributes.redeployTime),
            (owner) => createCenter(owner, center, onMark),
            allSite,
        ).merge(blockedDamage(parameters.blockedScale, isFriend));
    }

    if (skill.type === "S1") {
        return {
            ...unit,
            action: {
                ...action,
                definitions: [normal.attack],
                select: (battle, self) => normal.select(battle, self, null),
            },
            skill: { definition: createS1(skill) },
            hooks: hooks(),
        };
    }

    const program =
        skill.type === "S2" ? createS2(skill, normal.attack.id) : createS3(skill, normal.attack.id);

    return {
        ...unit,
        action: {
            ...action,
            definitions: [normal.attack, program.opening, program.attack],
            select: (battle, self) =>
                normal.select(
                    battle,
                    self,
                    self.skill.activation?.lifecycle === "ACTIVE" ? [program.attack.id] : null,
                ),
        },
        skill: { definition: program.skill },
        hooks: hooks("onMark" in program ? program.onMark : undefined),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
