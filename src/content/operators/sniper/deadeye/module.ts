import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { Hooks } from "../../../../core/hook.js";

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
