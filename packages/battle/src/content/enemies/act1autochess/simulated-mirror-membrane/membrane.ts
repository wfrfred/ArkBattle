import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install, remove, type Definition } from "../../../../core/effect/index.js";
import { isSilenced, silenceable } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";

const id = "simulated-mirror-membrane/max-hp";

export function hasMembrane(battle: BattleState, self: Unit) {
    return hasEffectiveEffect(battle, ref(self), { id });
}

export function membrane(maxHp: number): Hooks {
    const boost: Definition<object, Unit & vitality.Vitality> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setMaxHpContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: maxHp })],
                }),
            ),
        onDisable(battle, self) {
            const host = self.ref.host;
            battle = update(battle, host, vitality.removeMaxHpContribution(id));
            const unit = host.get(battle);
            if (unit?.lifecycle === "ACTIVE" && isSilenced(battle, host)) {
                battle = remove(battle, ref(self), "SILENCED");

                if (action.hasAction(unit)) {
                    battle = action.cancelForUnit(battle, ref(unit), "MODE_CHANGED");
                }
            }

            return battle;
        },
    };
    const passive = silenceable(boost);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            if (vitality.hasVitality(self) && !isSilenced(battle, host)) {
                battle = install(battle, ref(self), passive, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: true,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
