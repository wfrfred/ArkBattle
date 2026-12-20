import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasOffense,
    removeAttackContribution,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { hpRatio, living } from "../../../../core/unit/capability/vitality/index.js";
import { ref, tick, update } from "../../../../core/unit/index.js";

export function rage(attackBonus: number) {
    const id = "avenger/rage";
    const boost = setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attackBonus })],
    });
    const clear = removeAttackContribution(id);

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (living(self) && hasOffense(self)) {
                battle = update(battle, ref(self), hpRatio(self) <= 0.5 ? boost : clear);
            }

            return { state: battle, value: undefined };
        },
    });
}
