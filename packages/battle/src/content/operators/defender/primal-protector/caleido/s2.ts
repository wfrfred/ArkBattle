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
import { createPrepared, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred } from "../../../../common/targeting.js";
import { selectByBlockCapacity } from "../../../common/group-attack.js";
import { normalBehavior, slot, strike, timing } from "./attack.js";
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
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS") ||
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
                state: ep.deal(battle, request).state,
                value:
                    pending.type === "NORMAL"
                        ? { ...pending, amount: pending.amount * (1 - skill.damageReduction) }
                        : pending,
            };
        },
    };
}

function createSkill(
    skill: Skill,
    attack: Pick<ActionDefinition, "id">,
    opening: Pick<ActionDefinition, "id">,
): skills.Definition<object, object, Caleido> {
    const id = skill.id;
    const start = compose(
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
        setHook(receiving, convertDamage(skill)),
    );
    const end = compose(
        removeAttackContribution(id),
        vitality.removeMaxHpContribution(id),
        removeHook(receiving, id),
    );

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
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

export function createS2(skill: Skill) {
    const opening = startup.create("caleido/skill-startup", 15);
    const normal = normalBehavior();
    const action = createPrepared<object, { readonly maniaRatio: number }, Caleido>({
        ...slot,
        onStart: faceTarget,
        prepare(battle, host) {
            const self = host.get(battle)!;
            const activation = self.skill.activation;
            const active = activation?.lifecycle === "ACTIVE";
            if (!active) {
                const prepared = normal.prepare(battle, host);

                return {
                    state: prepared.state,
                    value: { ...prepared.value, data: { maniaRatio: 0 } },
                };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets: selectByBlockCapacity(battle, self, hatred(battle)),
                    timing,
                    data: { maniaRatio: skill.maniaRatio },
                },
            };
        },
        output: (battle, host, self) =>
            strike(battle, host, self, 1, self.state.round.data.maniaRatio),
    });

    return {
        action,
        definitions: [action, opening],
        skill: createSkill(skill, action, opening),
    };
}
