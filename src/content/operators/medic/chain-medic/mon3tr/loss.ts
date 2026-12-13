import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";

export function degeneration(
    perSecond: number,
    firstTicks: number,
): effects.Definition<{ readonly nextTick: number }, Unit & Vitality> {
    const amount = perSecond * 0.1;

    return {
        id: "mon3tr/degeneration",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick + firstTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                nextTick: battle.tick + secondsToTicks(0.1),
            });
            const host = self.ref.host;
            const request = damage.createRequest({
                source: host,
                target: host,
                nature: "LOSS",
                attackHit: null,
                hitRecovery: false,
                applyWay: "NONE",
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
    };
}
