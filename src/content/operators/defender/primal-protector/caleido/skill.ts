import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, setHook, removeHook, update, ref } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Caleido } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function convertDamage(skill: Skill): ReceivingHook {
    return {
        id: skill.id,
        priority: 0,
        invoke(battle, context, pending) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                (context.calculated.type !== "PHYSICAL" && context.calculated.type !== "ARTS") ||
                pending.type === "CANCELLED" ||
                pending.amount <= 0
            ) {
                return { state: battle, value: pending };
            }

            const self = context.request.target.get(battle);
            if (self === undefined || !hasElemental(self) || !vitality.isAlive(self)) {
                return { state: battle, value: pending };
            }

            const host = ref(self);
            const request: ep.Request = {
                source: host,
                target: host,
                attackType: "NONE",
                applyWay: "NONE",
                nature: "DAMAGE",
                parameters: { type: "MANIA", power: pending.amount * skill.convertedRatio },
            };

            return {
                state: ep.applyDamage(request, ep.calculateDamage(battle, request, null), null)
                    .state,
                value:
                    pending.type === "NORMAL"
                        ? { ...pending, amount: pending.amount * (1 - skill.damageReduction) }
                        : pending,
            };
        },
    };
}

export function createSkill(
    skill: Skill,
    attack: Pick<ActionDefinition, "id">,
): skills.Definition<object, object, Caleido> {
    const id = skill.id;
    const start = compose(
        compose(
            setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: skill.attack })],
            }),
            vitality.setMaxHpContribution({
                id,
                group: null,
                value: [modifier({ multiplier: skill.maxHp })],
            }),
        ),
        setHook(receiving, convertDamage(skill)),
    );
    const end = compose(
        compose(removeAttackContribution(id), vitality.removeMaxHpContribution(id)),
        removeHook(receiving, id),
    );

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, start), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, attack),
        },
    };
}
