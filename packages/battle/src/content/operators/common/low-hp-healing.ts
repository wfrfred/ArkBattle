import * as healing from "../../../core/battle/resource/hp/healing/index.js";
import { Hooks } from "../../../core/hook.js";
import { hpRatio } from "../../../core/unit/capability/vitality/index.js";

export interface LowHpHealing {
    readonly threshold: number;
    readonly scale: number;
    readonly comparison: "LT" | "LE";
}

export function lowHpHealing(id: string, bonus: LowHpHealing): Hooks {
    return Hooks.empty().set(healing.sourceOutput, {
        id,
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);
            if (target === undefined) {
                return false;
            }

            const ratio = hpRatio(target);

            return bonus.comparison === "LE" ? ratio <= bonus.threshold : ratio < bonus.threshold;
        },
        invoke: (battle, _context, amount) => ({ state: battle, value: amount * bonus.scale }),
    });
}
