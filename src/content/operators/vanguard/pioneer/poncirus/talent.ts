import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "poncirus/residence";
    const timer: Definition<object, Unit & vitality.Vitality> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            return reason === "EXPIRED" && self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? update(
                      battle,
                      self.ref.host,
                      vitality.setMaxHpContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: talent.maxHp })],
                      }),
                  )
                : battle;
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!vitality.hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, timer, {
                    source: host,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + talent.waitTicks },
                    resistable: false,
                    durable: false,
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
