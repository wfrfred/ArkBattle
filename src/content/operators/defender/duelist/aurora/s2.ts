import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    applyColdForEnemy,
    frozenForAlly,
    frozenForEnemy,
} from "../../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../../core/effects/abnormal/rules.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as ammo from "../../../../common/actions/ammo.js";
import { faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { melee } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Aurora } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const opening = startup.create("aurora/s2-startup", 20);
    const action = ammo.create<Aurora>({
        id: "aurora/s2-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 60,
                        triggers: [{ type: "RELEASE", offsetTicks: 9 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    targets: melee(battle, source, resolveRange(source), 1),
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            const source = host.get(battle)!;
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const frozen = () =>
                hasEffectiveEffect(battle, target, frozenForEnemy) ||
                hasEffectiveEffect(battle, target, frozenForAlly);
            const request = createRequest({
                source: host,
                target,
                attackHit: roundHit(self.state.round),
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: offense.resolveAttack(battle, source),
                        multiplier: frozen() ? skill.frozenScale : 1,
                    },
                },
            });
            const calculated = calculateDamage(battle, request, null);
            battle = calculated.state;

            if (calculated.value !== undefined && canReceiveHp(battle, target) && !frozen()) {
                battle = applyColdForEnemy(battle, target, host, skill.coldTicks);
            }

            return applyDamage(request, { ...calculated, state: battle }, null).state;
        },
    });
    const start = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.interval })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeIntervalContribution(skill.id),
    );
    const definition: skills.Definition<object, object, Aurora> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 9 } }),
            operations: {
                STOP: (battle, _host, active) => skills.finish(battle, skills.ref(active)),
            },
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return skills.ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return { action, opening, skill: definition };
}
