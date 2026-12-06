import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasClassification,
    matchesRank,
} from "../../../../core/unit/capability/classification/index.js";
import { hasSkill, modify } from "../../../../core/unit/capability/skill/index.js";
import { ref } from "../../../../core/unit/index.js";

export function eliteHitSp(sp: number): Hooks {
    if (sp <= 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "core-caster/elite-hit-sp",
        priority: 0,
        invoke(state, { request }, parameters) {
            const source = request.source?.get(state);
            const target = request.target.get(state);
            if (
                source !== undefined &&
                hasSkill(source) &&
                target !== undefined &&
                hasClassification(target) &&
                matchesRank(target, ["ELITE", "BOSS"])
            ) {
                state = modify(state, ref(source), sp, false).state;
            }

            return { state, value: parameters };
        },
    });
}
