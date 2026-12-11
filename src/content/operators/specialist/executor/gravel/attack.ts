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
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import { melee } from "../../../../common/targeting.js";
import type { Gravel } from "./unit.js";

const attackTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 29,
    triggers: [
        { type: "RELEASE", offsetTicks: 12 },
        { type: "RELEASE", offsetTicks: 18 },
    ],
    minScale: 0.1,
    maxScale: 1.1,
};

function hit(
    battle: BattleState,
    host: Ref<Gravel>,
    target: Ref<Unit & Vitality>,
    attackHit: AttackHit,
    hitRecovery: boolean,
): BattleState {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !isAlive(source) || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        attackHit,
        source: host,
        target,
        applyWay: "MELEE",
        hitRecovery,
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source) },
        },
    });
    const calculated = damage.calculateDamage(battle, request, null);

    // MultiMeleeAttack splits each calculated damage, not the input attack.
    return damage.applyDamage(
        request,
        {
            state: calculated.state,
            value:
                calculated.value === undefined
                    ? undefined
                    : {
                          ...calculated.value,
                          output: {
                              ...calculated.value.output,
                              amount: calculated.value.output.amount * 0.5,
                          },
                      },
        },
        null,
    ).state;
}

export function createNormal() {
    return createAttack<Gravel>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: attackTiming,
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value: unit === undefined ? [] : melee(battle, unit, resolveRange(unit), 1),
            };
        },
        output: (battle, host, self, _action, segmentIndex) =>
            hit(
                battle,
                host,
                self.state.round.targets[0],
                roundHit(self.state.round),
                segmentIndex === 0,
            ),
    });
}
