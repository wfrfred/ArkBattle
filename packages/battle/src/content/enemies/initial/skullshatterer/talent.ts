import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { cancelForUnit, hasAction } from "../../../../core/unit/capability/action/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { hpRatio, living } from "../../../../core/unit/capability/vitality/index.js";
import { ref, tick, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Skullshatterer } from "./unit.js";

const id = "skullshatterer/ignite";

export function isIgnited(self: Skullshatterer) {
    return self.offense.attack.contributions.some((entry) => entry.id === id);
}

export function talent({ threshold, attackBonus }: Parameters) {
    const ignite: effects.Definition<object, Unit & Offense> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: attackBonus })],
                }),
            ),
        onDisable: (battle, self) => update(battle, self.ref.host, removeAttackContribution(id)),
    };

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const owner = ref(previous).get(battle)!;
            if (living(owner) && hasAction(owner) && hasOffense(owner)) {
                const host = ref(owner);
                const active = effects.forHost(battle, host).find((e) => e.definition === ignite);
                const enraged = hpRatio(owner) <= threshold;
                if (enraged !== (active !== undefined)) {
                    battle = cancelForUnit(battle, host, "MODE_CHANGED");

                    if (active !== undefined) {
                        battle = effects.remove(battle, ref(active), "MODE_CHANGED");
                    } else if (host.get(battle)?.lifecycle === "ACTIVE") {
                        battle = effects.install(battle, host, ignite, {
                            source: host,
                            scopes: [],
                            expiration: { type: "INFINITE" },
                            enabled: true,
                            resistable: false,
                            durable: true,
                        }).state;
                    }
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
