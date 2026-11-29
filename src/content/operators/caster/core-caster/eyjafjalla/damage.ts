import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    applyDamage,
    calculateDamage,
    type Request,
} from "../../../../../core/battle/resource/hp/damage/index.js";

export function artsDamage(
    battle: BattleState,
    input: Omit<Request, "nature" | "parameters" | "killer"> & {
        readonly power: number;
        readonly multiplier: number;
        readonly penetration: number;
    },
) {
    const { power, multiplier, penetration, ...context } = input;
    const request: Request = {
        ...context,
        killer: context.source,
        nature: "DAMAGE",
        parameters: {
            type: "ARTS",
            attack: { power, multiplier, addition: 0 },
            // The source-less projectile branch only retains the cached attack value.
            penetration: { fixed: context.source === null ? 0 : penetration, proportional: 0 },
        },
    };

    return applyDamage(request, calculateDamage(battle, request, null), null);
}
