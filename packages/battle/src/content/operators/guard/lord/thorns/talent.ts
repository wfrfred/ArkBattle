import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasAction,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & ActionCapability & vitality.Vitality;

function attacking(self: Host) {
    return self.action.actions
        .values()
        .some(
            (action) => action.definition.normalAttack && action.execution?.lifecycle === "ACTIVE",
        );
}

export function recovery(talent: Parameters["recovery"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const { delayTicks, ratio } = talent;
    const id = "thorns/recovery";
    const bonus = [modifier({ addition: ratio })];
    const definition: effects.Definition<{ readonly readyAt: number }, Host> = {
        id,
        group: null,
        initialize: (battle) => ({ readyAt: battle.tick + delayTicks }),
        onEnable(battle, self) {
            const active = ref(self);

            return update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: (battle) => {
                        const current = active.get(battle)!;

                        return battle.tick >= current.state.readyAt &&
                            !attacking(active.host.get(battle)!)
                            ? bonus
                            : [];
                    },
                }),
            );
        },
        onTick(battle, self) {
            return attacking(self.ref.host.get(battle)!)
                ? effects.setState(battle, ref(self), { readyAt: battle.tick + delayTicks })
                : battle;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoveryRatio", `@effect/${self.id}/recovery`),
            ),
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!hasAction(self) || !vitality.hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value: undefined,
            };
        },
    });
}
