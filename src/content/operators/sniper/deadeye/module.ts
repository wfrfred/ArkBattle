import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { Hooks } from "../../../../core/hook.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";

export interface DistanceBonus {
    readonly minimum: number;
    readonly maximum: number;
    readonly ratio: number;
}

export function distanceDamage(bonus: DistanceBonus | null): Hooks {
    if (bonus === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceOutput, {
        id: "deadeye/distance-damage",
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                target === undefined ||
                request.nature === "LOSS"
            ) {
                return { state: battle, value: amount };
            }

            const distance = Vec2.length(Vec2.sub(source.position, target.position));
            const factor = Math.max(
                0,
                Math.min(1, (distance - bonus.minimum) / (bonus.maximum - bonus.minimum)),
            );

            return { state: battle, value: amount * (1 + bonus.ratio * factor) };
        },
    });
}

export function recoverOnSurvival(sp: number): Hooks {
    return Hooks.empty().set(damage.sourceApplied, {
        id: "deadeye/recover-on-survival",
        priority: 0,
        invoke(battle, { request }) {
            const owner = request.source?.get(battle);
            if (
                owner?.lifecycle === "ACTIVE" &&
                skills.hasSkill(owner) &&
                canReceiveHp(battle, request.target)
            ) {
                battle = skills.modify(battle, ref(owner), sp, false).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
