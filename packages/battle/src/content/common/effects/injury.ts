import * as ep from "../../../core/battle/resource/ep/damage/index.js";
import type * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { hasElemental, type Type } from "../../../core/unit/capability/elemental/index.js";
import { ref } from "../../../core/unit/index.js";

export function fromDamage(
    id: string,
    type: Type,
    ratio: number,
    attackType: ep.AttackType,
): damage.AppliedHook {
    return {
        id,
        priority: 0,
        invoke(battle, { request, received }) {
            const target = request.target.get(battle);
            if (
                request.nature !== "LOSS" &&
                received.amount > 0 &&
                target !== undefined &&
                hasElemental(target)
            ) {
                battle = ep.deal(battle, {
                    source: request.source,
                    target: ref(target),
                    attackType,
                    applyWay: "NONE",
                    nature: "DAMAGE",
                    parameters: { type, power: received.amount * ratio },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    };
}
