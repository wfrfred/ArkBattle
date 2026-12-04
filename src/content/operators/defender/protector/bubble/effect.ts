import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { damage as damageTarget } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const spikeId = "bubble/spike-shield";

function attackDebuff(reduction: number): Definition<object, Unit & offense.Offense> {
    return {
        id: spikeId,
        group: { id: spikeId, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + reduction })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}

export function talent(parameters: Parameters["talent"]): Hooks {
    if (parameters === null) {
        return Hooks.empty();
    }

    const debuff = attackDebuff(parameters.attackReduction);

    return Hooks.empty().set(receiving, {
        id: spikeId,
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const host = context.request.target.get(battle);
            const source = context.request.source?.get(battle);
            if (
                host === undefined ||
                !hasClassification(host) ||
                source === undefined ||
                !hasTargetable(source) ||
                source.targetable.category !== "DEFAULT" ||
                !offense.hasOffense(source) ||
                !damageTarget(host)(battle)(source)
            ) {
                return { state: battle, value: pending };
            }

            return {
                state: install(battle, ref(source), debuff, {
                    source: context.request.target,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + parameters.durationTicks },
                    enabled: true,
                }).state,
                value: pending,
            };
        },
    });
}

export function reflection(id: string, scale: number): ReceivingHook {
    return {
        id,
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const host = context.request.target.get(battle);
            const source = context.request.source?.get(battle);
            if (
                host?.lifecycle !== "ACTIVE" ||
                source?.lifecycle !== "ACTIVE" ||
                !vitality.hasVitality(source) ||
                !vitality.isAlive(source) ||
                !hasClassification(source) ||
                source.definition.classification.side !== "ENEMY"
            ) {
                return { state: battle, value: pending };
            }

            const request: damage.Request = {
                source: context.request.target,
                killer: context.request.target,
                target: ref(source),
                attackType: "NORMAL",
                applyWay: "NONE",
                nature: "DAMAGE",
                hitRecovery: true,
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: vitality.resolveDefense(battle, host),
                        multiplier: scale,
                        addition: 0,
                    },
                    penetration: { fixed: 0, proportional: 0 },
                },
            };
            // DamageViaAttr preserves the source identity but omits source calculation modifiers.
            const calculated = damage.calculateDamage(battle, request, {
                exclude: [[damage.sourceFormula, null]],
            });

            return {
                state: damage.applyDamage(request, calculated, null).state,
                value: pending,
            };
        },
    };
}
