import type { State as BattleState } from "../../../../core/battle/index.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { dodge, unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    hasVitality,
    resolveMaxHp,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface State {
    readonly threshold: number;
    readonly nextTick: number;
}

export function passive({ ratio, chance, durationTicks }: Parameters["evade"]) {
    const id = "simulated-cocoon/evade";
    const evade = {
        ...dodge(chance, ["PHYSICAL", "ARTS"]),
        id,
        group: { id, type: "DEFAULT", priority: 0 },
    } as const;

    function ticker(maxHp: number): effects.Definition<State, Unit & Vitality & Shiftable> {
        const step = maxHp * ratio;

        function check(battle: BattleState, self: effects.Effect<State, Unit & Vitality>) {
            const host = self.ref.host;
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || owner.vitality.health.hp >= self.state.threshold) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                ...self.state,
                threshold: self.state.threshold - step,
            });

            return effects.install(battle, host, evade, {
                source: host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: effects.duration(durationTicks),
            }).state;
        }

        return {
            ...receivingEffect<State>(
                "simulated-cocoon/evade-ticker",
                null,
                (state) => ({ threshold: maxHp - step, nextTick: state.tick + TICKS_PER_SECOND }),
                0,
                (state, self, _context, pending) => ({ state: check(state, self), value: pending }),
            ),
            onTick(battle, self) {
                if (battle.tick < self.state.nextTick) {
                    return battle;
                }

                battle = effects.setState(battle, ref(self), {
                    ...self.state,
                    nextTick: battle.tick + TICKS_PER_SECOND,
                });

                return check(battle, ref(self).get(battle)!);
            },
        };
    }

    return Hooks.empty().set(entered, {
        id: "simulated-cocoon/passive",
        priority: 0,
        invoke(battle, owner) {
            if (!hasVitality(owner) || !shiftable.hasShiftable(owner)) {
                return { state: battle, value: undefined };
            }

            const host = ref(owner);
            const maxHp = resolveMaxHp(owner.definition.vitality, owner.vitality);
            const definition = effects.composeEffect(ticker(maxHp), [
                selfBind,
                blockFree,
                unbalanceImmunity,
            ]);
            const result = effects.install(battle, host, definition, {
                source: host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: true,
                expiration: { type: "INFINITE" },
            });

            return { state: result.state, value: undefined };
        },
    });
}
