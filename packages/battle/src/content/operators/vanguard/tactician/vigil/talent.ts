import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import { damage, decrease } from "../../../../../core/battle/resource/hp/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { createDefense } from "../../../../common/effects/steal.js";
import { ownerOf } from "../../../common/summon-owner.js";
import { belongsTo } from "../owner.js";
import { isRallyPoint } from "../rally-point.js";
import type { Parameters } from "./parameters.js";

export function blockedByPack(battle: BattleState, source: Ref<Unit>, target: Ref<Unit>) {
    const unit = target.get(battle);
    if (!unit || !blockable.hasBlockable(unit)) {
        return false;
    }

    const blocker = blockerOf(battle, ref(unit))?.get(battle);

    return (
        blocker !== undefined &&
        isRallyPoint(blocker) &&
        (blocker.ref === source || belongsTo(battle, blocker, ownerOf(battle, source)))
    );
}

export function instinctHooks(talent: Parameters["instincts"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const hooks = Hooks.empty().set(damage.sourceFormula, {
        id: "vigil/penetration",
        priority: 0,
        invoke(battle, { source, request }, parameters) {
            if (
                parameters.type !== "PHYSICAL" ||
                !source ||
                !blockedByPack(battle, source, request.target)
            ) {
                return { state: battle, value: parameters };
            }

            const { penetration } = parameters;

            return {
                state: battle,
                value: {
                    ...parameters,
                    penetration: { ...penetration, fixed: penetration.fixed + talent.penetration },
                },
            };
        },
    });

    if (!talent.steal) {
        return hooks;
    }

    const id = "vigil/steal-defense";
    const steal = createDefense(id, talent.steal.amount, talent.steal.limit);

    return hooks.set(decrease.settling, {
        id,
        priority: 0,
        accepts: (_battle, _context, pending) => pending.type !== "CANCELLED",
        invoke(battle, context, pending) {
            const { source, target } = context.request;
            if (
                context.type === "DAMAGE" &&
                context.request.nature === "DAMAGE" &&
                source &&
                blockedByPack(battle, source, target)
            ) {
                battle = steal.apply(battle, source, target, []);
            }

            return { state: battle, value: pending };
        },
    });
}
