import type { Result, State as BattleState } from "../../core/battle/index.js";
import type { Ref } from "../../core/common/ref.js";
import { ref, type Unit } from "../../core/unit/index.js";
import { resolveAttack, type Offense } from "../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../core/unit/capability/vitality/index.js";
import {
    applyDamage,
    calculateDamage,
    type ApplyWay,
    type DamageType,
    type Outcome,
    type Request,
} from "../../core/battle/resource/hp/damage/index.js";

export function normalDamage(
    battle: BattleState,
    input: {
        readonly source: Ref<Unit> | null;
        readonly killer: Ref<Unit> | null;
        readonly target: Ref<Unit & Vitality>;
        readonly applyWay: ApplyWay;
        readonly type: DamageType;
        readonly power: number;
        readonly multiplier?: number;
    },
): Result<Outcome> {
    const { type, power, multiplier = 1, ...identity } = input;
    const attack = { power, multiplier, addition: 0 };
    const request: Request = {
        ...identity,
        attackType: "NORMAL",
        nature: "DAMAGE",
        hitRecovery: true,
        parameters:
            type === "PHYSICAL" || type === "ARTS"
                ? { type, attack, penetration: { fixed: 0, proportional: 0 } }
                : { type, attack },
    };

    return applyDamage(request, calculateDamage(battle, request, null), null);
}

export function normalAttack(
    battle: BattleState,
    input: {
        readonly source: Ref<Unit & Offense>;
        readonly target: Ref<Unit>;
        readonly applyWay: ApplyWay;
        readonly type: DamageType;
        readonly multiplier?: number;
    },
): Result<Outcome> {
    const { source, target, ...hit } = input;
    const receiver = target.get(battle);
    const attacker = source.get(battle);
    if (receiver === undefined || !living(receiver) || attacker === undefined) {
        return { state: battle, value: { type: "REJECTED" } };
    }

    return normalDamage(battle, {
        ...hit,
        source,
        killer: source,
        target: ref(receiver),
        power: resolveAttack(battle, attacker),
    });
}
