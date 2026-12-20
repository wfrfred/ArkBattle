import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install } from "../../../../core/effect/index.js";
import { barrier } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const defenseId = "rat-king/defense";

export function hasShield(self: vitality.Vitality) {
    return self.vitality.defense.contributions.some((entry) => entry.id === defenseId);
}

export function shield({ capacity, defenseBonus }: Parameters) {
    const layer = barrier(capacity, true, 0, ["ARTS"]);
    const last: typeof layer = {
        ...layer,
        onEnd(battle, self, reason) {
            battle = layer.onEnd?.(battle, self, reason) ?? battle;

            return reason === "DEPLETED"
                ? update(battle, self.ref.host, vitality.removeContribution("defense", defenseId))
                : battle;
        },
    };

    return Hooks.empty().set(entered, {
        id: "rat-king/shield",
        priority: 0,
        invoke(battle, self) {
            if (vitality.hasVitality(self)) {
                const host = ref(self);
                battle = update(
                    battle,
                    host,
                    vitality.setContribution("defense", {
                        id: defenseId,
                        group: null,
                        value: [modifier({ addition: defenseBonus })],
                    }),
                );

                for (const definition of [layer, layer, last]) {
                    battle = install(battle, host, definition, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: true,
                        expiration: { type: "INFINITE" },
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}

export function enrage({ threshold, damageScale }: Parameters) {
    return Hooks.empty().set(damage.sourceOutput, {
        id: "rat-king/enrage",
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            const active =
                request.nature !== "LOSS" &&
                source !== undefined &&
                vitality.hasVitality(source) &&
                vitality.hpRatio(source) <= threshold;

            return { state: battle, value: active ? amount * damageScale : amount };
        },
    });
}
