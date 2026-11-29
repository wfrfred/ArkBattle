import * as modifier from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    setContribution,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered } from "../../../../../core/unit/hook.js";
import { ref, update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";

export type Matterhorn = Operator & ActionCapability<Matterhorn> & SkillCapability<Matterhorn>;

export function create(parameters: Parameters) {
    const { attributes, resistanceBonus } = parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 40,
            releaseTicks: 15,
            minScale: 0.1,
            maxScale: 2,
        },
        (battle, source) => selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    );

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks:
            resistanceBonus === 0
                ? Hooks.empty()
                : Hooks.empty().set(entered, {
                      id: "matterhorn/snowfield-guardian",
                      priority: 0,
                      invoke: (state, unit) => ({
                          state: hasVitality(unit)
                              ? update(
                                    state,
                                    ref(unit),
                                    setContribution("resistance", {
                                        id: "matterhorn/snowfield-guardian",
                                        group: null,
                                        value: [modifier.create({ addition: resistanceBonus })],
                                    }),
                                )
                              : state,
                          value: undefined,
                      }),
                  }),
    } satisfies Matterhorn["definition"];
}
