import type { State as BattleState } from "../../../core/battle/index.js";
import * as ep from "../../../core/battle/resource/ep/damage/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { hasElemental, type Type } from "../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../core/unit/index.js";
import { create as createAttack } from "../../common/actions/attack.js";
import { meleeOutput } from "../../common/actions/melee.js";
import { blockerStrike, type Attack, type Host, type MeleeTiming } from "./attack.js";

export function deal(
    battle: BattleState,
    source: Ref<Unit> | null,
    receiver: Ref<Unit & Vitality>,
    type: Type,
    power: number,
): BattleState {
    const target = receiver.get(battle);
    if (power === 0 || target === undefined || !hasElemental(target)) {
        return battle;
    }

    return ep.deal(battle, {
        source,
        target: ref(target),
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type, power },
    }).state;
}

export function createElementalBlockerAttack(
    damageType: "PHYSICAL" | "ARTS",
    element: Type,
    ratio: number,
    timing: MeleeTiming,
): Attack {
    const strike = meleeOutput(damageType);

    return createAttack<Host>({
        ...blockerStrike("normal-attack", damageType, timing),
        output(battle, host, self, action, index) {
            const target = self.state.round.targets[0];

            // 原生 AlwaysNext 在主伤害被抵挡后仍执行损伤节点。
            battle = strike(battle, host, self, action, index);
            const source = host.get(battle);

            return source === undefined
                ? battle
                : deal(battle, host, target, element, resolveAttack(battle, source) * ratio);
        },
    });
}
