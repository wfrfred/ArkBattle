import type { State as BattleState } from "../../battle/state.js";
import { createRequest, type DamageType } from "../../battle/resource/hp/damage/contract.js";
import type { AttackType } from "../../battle/resource/damage.js";
import { calculateDamage } from "../../battle/resource/hp/damage/calculate.js";
import { applyDamage } from "../../battle/resource/hp/damage/apply.js";
import * as units from "../../unit/query.js";
import type { Unit } from "../../unit/unit.js";
import { hasVitality } from "../../unit/capability/vitality/capability.js";

export function hurt(
    battle: BattleState,
    host: Unit,
    type: DamageType,
    power: number,
    attackType: AttackType,
    hitRecovery: boolean,
): BattleState {
    if (!hasVitality(host)) {
        return battle;
    }

    const request = createRequest({
        attackType,
        attackHit: null,
        applyWay: "NONE",
        source: null,
        target: units.ref(host),
        hitRecovery,
        parameters: { type, attack: { power } },
    });

    return applyDamage(request, calculateDamage(battle, request, null), null).state;
}
