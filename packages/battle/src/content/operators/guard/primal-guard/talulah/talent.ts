import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { entered, type Unit } from "../../../../../core/unit/index.js";
import { fromDamage } from "../../../../common/effects/injury.js";
import type { Parameters } from "./parameters.js";

interface Charge {
    readonly count: number;
    readonly nextTick: number;
}

export function createTalent({ burnRatio, charge }: Parameters) {
    const hooks = Hooks.empty().set(damage.sourceApplied, {
        ...fromDamage("talulah/burning", "BURN", burnRatio, "NONE"),
        accepts: (_battle, { basis }) => basis.type === "ARTS",
    });
    if (charge === null) {
        return { hooks, completed: undefined };
    }

    const { step, limit, delayTicks, intervalTicks } = charge;
    const definition: effects.Definition<Charge, Unit> = {
        id: "talulah/arcane",
        group: null,
        initialize: (battle) => ({ count: 0, nextTick: battle.tick + delayTicks + intervalTicks }),
        onTick(battle, self) {
            const { count, nextTick } = self.state;
            if (count === limit || battle.tick < nextTick) {
                return battle;
            }

            return effects.setState(battle, ref(self), {
                count: count + 1,
                nextTick: battle.tick + intervalTicks,
            });
        },
    };

    function current(battle: BattleState, host: Ref<Unit>) {
        const active = effects
            .forHost(battle, host)
            .find((e) => e.definition === definition && e.lifecycle === "ACTIVE");

        return active && effects.get(battle, ref(active), definition);
    }

    return {
        hooks: hooks
            .set(entered, {
                id: "talulah/arcane",
                priority: 0,
                invoke(battle, self) {
                    const host = ref(self);

                    return {
                        state: effects.install(battle, host, definition, {
                            source: host,
                            scopes: [],
                            expiration: { type: "INFINITE" },
                            enabled: true,
                            resistable: false,
                            durable: true,
                        }).state,
                        value: undefined,
                    };
                },
            })
            .set(damage.sourceOutput, {
                id: "talulah/arcane",
                priority: 0,
                accepts: (_battle, { basis, request }) =>
                    request.nature !== "LOSS" &&
                    (basis.type === "ARTS" || basis.type === "ELEMENTAL"),
                invoke(battle, { request }, amount) {
                    const count = current(battle, request.source!)?.state.count ?? 0;

                    return { state: battle, value: amount * (1 + step * count) };
                },
            }),
        completed: (battle: BattleState, host: Ref<Unit>) => {
            const self = current(battle, host);
            if (!self) {
                return battle;
            }

            return effects.setState(battle, ref(self), {
                count: Math.max(0, self.state.count - 1),
                nextTick: battle.tick + delayTicks + intervalTicks,
            });
        },
    };
}
