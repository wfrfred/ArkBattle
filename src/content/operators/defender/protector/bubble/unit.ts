import { create as modifier } from "../../../../../core/common/modifier.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { talent } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";

export type Bubble = Operator & ActionCapability<Bubble> & SkillCapability<Bubble>;

export function create(parameters: Parameters) {
    const { attributes, blockedDefense } = parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            releaseTicks: 11,
            minScale: 0.1,
            maxScale: 2,
        },
        (battle, source) => selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    );
    let hooks = talent(parameters.talent);
    if (blockedDefense !== 0) {
        const contribution = [modifier({ multiplier: blockedDefense })];
        hooks = hooks.set(entered, {
            id: "bubble/blocked-defense",
            priority: 0,
            invoke: (state, self) => ({
                state: vitality.hasVitality(self)
                    ? update(
                          state,
                          ref(self),
                          vitality.setContribution("defense", {
                              id: "bubble/blocked-defense",
                              group: null,
                              value: (_battle, target) =>
                                  blocker.hasBlocker(target) && target.blocker.relations.length > 0
                                      ? contribution
                                      : [],
                          }),
                      )
                    : state,
                value: undefined,
            }),
        });
    }

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks,
    } satisfies Bubble["definition"];
}
