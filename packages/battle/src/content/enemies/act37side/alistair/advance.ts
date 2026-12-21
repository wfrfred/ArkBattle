import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "alistair/advance";

type Host = Unit & actions.ActionCapability & vitality.Vitality;

export function advanced(battle: BattleState, host: Ref<Unit>) {
    return hasEffectiveEffect(battle, host, { id });
}

export function advance({ threshold, defenseBonus, resistanceBonus }: Parameters) {
    const boost: effects.Definition<object, Host> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ multiplier: defenseBonus })],
                    }),
                    vitality.setContribution("resistance", {
                        id,
                        group: null,
                        value: [modifier({ addition: resistanceBonus })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            ),
    };
    const checker: effects.Definition<{ readonly low: boolean }, Host> = {
        id: "alistair/threshold",
        group: null,
        initialize: () => ({ low: false }),
        onTick(battle, self) {
            const host = self.ref.host;
            const owner = host.get(battle)!;
            const low = vitality.hpRatio(owner) <= threshold;
            if (!vitality.living(owner) || low === self.state.low) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { low });

            // The checker rearms on healing. Its unmanaged infinite buff has no toggle-off removal.
            if (!low) {
                return battle;
            }

            battle = actions.cancelForUnit(
                battle,
                host,
                "MODE_CHANGED",
                (_state, { definition }) => definition.id !== "Suicide",
            );
            const current = host.get(battle);
            if (!current || !vitality.living(current)) {
                return battle;
            }

            battle = actions.clearCooldown(
                battle,
                ref(current.action.actions.get("normal-attack")!),
            );

            return effects.install(battle, host, boost, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };

    return Hooks.empty().set(entered, {
        id: checker.id,
        priority: 0,
        invoke(battle, self) {
            if (actions.hasAction(self) && vitality.hasVitality(self)) {
                const host = ref(self);
                battle = effects.install(battle, host, checker, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
