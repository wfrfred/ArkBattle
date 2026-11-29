import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { resolveCapacity } from "../../../../../core/unit/capability/blocking/blocker/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import { createHooks } from "./talent.js";

export type Estelle = Operator & ActionCapability<Estelle> & SkillCapability<Estelle>;

export function create(parameters: Parameters) {
    const { attributes } = parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            releaseTicks: 11,
            minScale: 0.1,
            maxScale: 1,
        },
        (battle, source) =>
            selectNormalMeleeTargets(
                battle,
                source,
                source.range.tiles,
                Math.max(1, resolveCapacity(source.definition.blocker, source.blocker)),
                // The ALL range fallback uses creation order after the blocked prefix.
                (left, right) => left.ref.id - right.ref.id,
            ),
    );

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: createHooks(parameters),
    } satisfies Estelle["definition"];
}
