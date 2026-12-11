import type { State as BattleState } from "../../../../../core/battle/index.js";
import { applyDamage, createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";

export function loseHp(battle: BattleState, host: Ref<Unit & Vitality>, amount: number) {
    const request = createRequest({
        source: host,
        target: host,
        attackHit: null,
        nature: "LOSS",
        applyWay: "NONE",
        hitRecovery: false,
        parameters: { type: "TRUE", attack: { power: amount } },
    });

    return applyDamage(
        request,
        {
            state: battle,
            value: {
                type: "TRUE",
                power: amount,
                formulaAmount: amount,
                output: { type: "NORMAL", amount },
            },
        },
        null,
    ).state;
}
