import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { undead } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasVitality,
    hpRatio,
    isAlive,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    removeHook,
    setHook,
    tick,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { permanent } from "./effect.js";
import type { Parameters } from "./parameters.js";

function resistance(reduction: number): effects.Definition<object, Unit & Vitality> {
    return {
        id: "entelechia/resistance",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/resistance`,
                    priority: 0,
                    accepts: (_battle, context, pending) =>
                        context.type === "DAMAGE" &&
                        context.request.nature !== "LOSS" &&
                        context.basis.type === "PHYSICAL" &&
                        pending.type === "NORMAL",
                    invoke: (battle, _context, pending) => ({
                        state: battle,
                        value: { ...pending, amount: pending.amount * (1 - reduction) },
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(receiving, `@effect/${self.id}/resistance`)),
    };
}

export function replenishment(parameters: NonNullable<Parameters["replenishment"]>) {
    const id = "entelechia/replenishment";
    const protection = resistance(parameters.reduction);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const initial = { ...permanent, source: host };
            const { state, value: guard } = effects.install(battle, host, undead, initial);
            battle = state;

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            return {
                state: update(
                    battle,
                    host,
                    setHook(tick, {
                        id,
                        priority: 0,
                        invoke(battle) {
                            const source = host.get(battle)!;
                            if (!isAlive(source) || hpRatio(source) > parameters.threshold) {
                                return { state: battle, value: undefined };
                            }

                            battle = update(battle, host, removeHook(tick, id));
                            battle = heal(battle, {
                                source: host,
                                target: host,
                                parameters: {
                                    power: resolveMaxHp(
                                        source.definition.vitality,
                                        source.vitality,
                                    ),
                                    multiplier: parameters.healing,
                                },
                            }).state;

                            if (guard !== null) {
                                battle = effects.remove(battle, guard);
                            }

                            return {
                                state: effects.install(battle, host, protection, initial).state,
                                value: undefined,
                            };
                        },
                    }),
                ),
                value: undefined,
            };
        },
    });
}
