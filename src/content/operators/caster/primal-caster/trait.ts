import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as ep from "../../../../core/battle/resource/ep/damage/index.js";
import {
    hasElemental,
    getRecovery,
    type Type,
} from "../../../../core/unit/capability/elemental/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";

export function isInBurst(unit: Unit, type?: Type): boolean {
    if (!hasElemental(unit)) {
        return false;
    }

    const recovery = getRecovery(unit);

    return recovery !== null && (type === undefined || recovery.type === type);
}

export function epFromArtsDamage(id: string, type: Type, ratio: number): damage.AppliedHook {
    return {
        id,
        priority: 0,
        invoke(battle, { request, calculated, received }) {
            const target = request.target.get(battle);
            if (
                calculated.type !== "ARTS" ||
                request.nature === "LOSS" ||
                received.amount <= 0 ||
                target === undefined ||
                !hasElemental(target)
            ) {
                return { state: battle, value: undefined };
            }

            const injury: ep.Request = {
                source: request.source,
                target: ref(target),
                attackType: "NONE",
                applyWay: "NONE",
                nature: "DAMAGE",
                parameters: { type, power: received.amount * ratio },
            };

            return {
                state: ep.applyDamage(injury, ep.calculateDamage(battle, injury, null), null).state,
                value: undefined,
            };
        },
    };
}
