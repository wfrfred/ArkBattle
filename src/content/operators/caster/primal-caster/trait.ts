import type { State, Result } from "../../../../core/battle/index.js";
import * as ep from "../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import {
    hasElemental,
    getRecovery,
    type Type,
} from "../../../../core/unit/capability/elemental/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { fromDamage } from "../../../common/effects/injury.js";

export function isInBurst(unit: Unit, type?: Type): boolean {
    if (!hasElemental(unit)) {
        return false;
    }

    const recovery = getRecovery(unit);

    return recovery !== null && (type === undefined || recovery.type === type);
}

export function epFromArtsDamage(id: string, type: Type, ratio: number): damage.AppliedHook {
    return {
        ...fromDamage(id, type, ratio, "NONE"),
        accepts: (_battle, { basis }) => basis.type === "ARTS",
    };
}

export function dealWithInjury(
    battle: State,
    request: damage.Request,
    type: Type,
    ratio: number,
): Result<damage.Outcome> {
    const hit = damage.deal(battle, request);
    if (hit.value.type !== "APPLIED" || hit.value.application.hpLoss === 0) {
        return hit;
    }

    const target = request.target.get(hit.state);
    if (target === undefined || !hasElemental(target)) {
        return hit;
    }

    const injury = ep.deal(hit.state, {
        source: request.source,
        target: ref(target),
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type, power: hit.value.application.hpLoss * ratio },
    });

    return { state: injury.state, value: hit.value };
}
