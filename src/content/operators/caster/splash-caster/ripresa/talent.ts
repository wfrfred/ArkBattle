import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Ripresa } from "./unit.js";

export function splashDamage(
    battle: BattleState,
    host: Ref<Ripresa>,
    target: Ref<Unit & Vitality>,
    applyWay: damage.ApplyWay,
    attackScale: number,
    targetCount: number,
    talent: Parameters["talent"],
    attackHit: AttackHit,
): BattleState {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !isAlive(source) || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        attackHit,
        source: host,
        target,
        applyWay,
        parameters: {
            type: "ARTS",
            attack: { power: resolveAttack(battle, source), multiplier: attackScale },
        },
    });
    const calculated = damage.calculateDamage(battle, request, null);
    const output = calculated.value;

    return damage.applyDamage(
        request,
        {
            state: calculated.state,
            value:
                output?.type === "ARTS" && talent !== null && targetCount >= talent.minimumTargets
                    ? { ...output, amount: output.amount * talent.scale }
                    : output,
        },
        null,
    ).state;
}
