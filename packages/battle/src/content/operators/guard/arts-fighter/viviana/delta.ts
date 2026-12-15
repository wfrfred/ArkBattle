import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { getRecovery, hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";

export function burningDamage(ratio: number) {
    const id = "viviana/burning";

    return Hooks.empty().set(damage.sourceOutput, {
        id,
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);
            if (
                request.nature !== "LOSS" &&
                source?.lifecycle === "ACTIVE" &&
                hasOffense(source) &&
                target !== undefined &&
                hasElemental(target) &&
                getRecovery(target)?.type === "BURN"
            ) {
                const addition = damage.createRequest({
                    source: request.source,
                    target: request.target,
                    attackType: "ADDITION",
                    applyWay: "NONE",
                    attackHit: request.attackHit,
                    parameters: {
                        type: "ELEMENTAL",
                        attack: { power: resolveAttack(battle, source), multiplier: ratio },
                    },
                });
                const formula = damage.formula(battle, addition, request.source);
                battle = damage.apply(
                    damage.output(formula, { exclude: [[damage.sourceOutput, id]] }),
                ).state;
            }

            return { state: battle, value: amount };
        },
    });
}
