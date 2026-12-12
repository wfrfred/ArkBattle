import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { rank } from "../../../../core/unit/capability/classification/index.js";
import { hasSkill, modify } from "../../../../core/unit/capability/skill/index.js";
import {
    hasOffense,
    setPenetrationContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";

const eliteRank = rank(["ELITE", "BOSS"]);

export function eliteHitSp(sp: number): Hooks {
    if (sp <= 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "core-caster/elite-hit-sp",
        priority: 0,
        invoke(state, { request, source: host }, parameters) {
            const source = host?.get(state);
            const target = request.target.get(state);
            if (
                source !== undefined &&
                hasSkill(source) &&
                target !== undefined &&
                eliteRank(target)
            ) {
                state = modify(state, ref(source), sp, false).state;
            }

            return { state, value: parameters };
        },
    });
}

export function fixedResistancePenetration(fixed: number): Hooks {
    if (fixed === 0) {
        return Hooks.empty();
    }

    const id = "core-caster/fixed-resistance-penetration";
    const change = setPenetrationContribution("ARTS", "fixed", {
        id,
        group: null,
        value: [modifier({ addition: fixed })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, host) => ({
            state: hasOffense(host) ? update(battle, ref(host), change) : battle,
            value: undefined,
        }),
    });
}
