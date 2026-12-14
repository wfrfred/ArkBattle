import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../core/common/ref.js";
import * as timer from "../../../core/common/timer.js";
import * as effects from "../../../core/effect/index.js";
import {
    canReceiveHp,
    resolveMaxHp,
    type Vitality,
} from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";

export interface LossState {
    readonly installedAt: number;
    readonly timer: timer.PeriodicTimer;
}

type PeriodicLoss = effects.Definition<LossState, Unit & Vitality>;

export function periodicMaxHpLoss(ratio: number, intervalTicks: number) {
    return periodicLoss(
        (unit) => resolveMaxHp(unit.definition.vitality, unit.vitality) * ratio,
        intervalTicks,
        "NORMAL",
    );
}

export function periodicFixedHpLoss(amount: number, intervalTicks: number) {
    return periodicLoss(() => amount, intervalTicks, "BUFF");
}

function periodicLoss(
    resolveAmount: (unit: Unit & Vitality) => number,
    intervalTicks: number,
    attackType: damage.AttackType,
) {
    return {
        initialize: (battle) => ({
            installedAt: battle.tick,
            timer: timer.periodic(intervalTicks),
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const next = timer.advance(self.state.timer, 1);
            battle = effects.setState(battle, ref(self), { ...self.state, timer: next.timer });
            const target = self.ref.host;
            if (!next.triggered || !canReceiveHp(battle, target)) {
                return battle;
            }

            const amount = resolveAmount(target.get(battle)!);
            const request = damage.createRequest({
                source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                killer: self.source,
                target,
                attackHit: null,
                attackType,
                nature: "LOSS",
                applyWay: "NONE",
                hitRecovery: false,
                parameters: { type: "TRUE", attack: { power: amount } },
            });

            return damage.apply({
                state: battle,
                request,
                value: {
                    basis: { type: "TRUE", power: amount },
                    initial: { type: "NORMAL", amount },
                },
            }).state;
        },
    } satisfies Pick<PeriodicLoss, "initialize" | "onTick">;
}
