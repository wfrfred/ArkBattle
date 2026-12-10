import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Definition, type Expiration } from "../../../../../core/effect/index.js";
import { remainingTime } from "../../../../../core/effect/expiration.js";
import {
    barrier,
    setBarrierAmount,
    type BarrierState,
} from "../../../../../core/effects/protection.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { passive, timedEffect } from "./deployment-skill.js";
import type { Parameters } from "./parameters.js";

function remainingBarrierRatio(
    battle: BattleState,
    expiration: Expiration,
    durationTicks: number,
): number {
    const elapsedSeconds = Math.floor(
        (durationTicks - remainingTime(expiration, battle.tick)) / TICKS_PER_SECOND,
    );

    return Math.max(0, 1 - (elapsedSeconds * TICKS_PER_SECOND) / durationTicks);
}

function fadingBarrier(
    amount: number,
    durationTicks: number,
): Definition<BarrierState, Unit & vitality.Vitality> {
    return {
        ...barrier(amount),
        onTick(battle, self, previous) {
            const from = remainingBarrierRatio(battle, previous, durationTicks);
            const to = remainingBarrierRatio(battle, self.expiration, durationTicks);

            return from === to
                ? battle
                : setBarrierAmount(battle, ref(self), (self.state.amount * to) / from);
        },
    };
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    return passive(skill.id, (state, host) => {
        const self = host.get(state)!;
        const amount = vitality.resolveMaxHp(self.definition.vitality, self.vitality) * skill.ratio;

        return timedEffect(fadingBarrier(amount, skill.durationTicks), skill.durationTicks)(
            state,
            host,
        );
    });
}
