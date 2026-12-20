import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../core/battle/resource/hp/healing/index.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function vampirism({ baseScale, blockScale, healScale }: Parameters) {
    return Hooks.empty()
        .set(damage.sourceFormula, {
            id: "newborn-bloodline/pressure",
            priority: 0,
            invoke(battle, { request }, parameters) {
                const target = request.target.get(battle);
                const count =
                    target !== undefined && blocker.hasBlocker(target)
                        ? target.blocker.relations.length
                        : 0;
                const attack = parameters.attack;

                return {
                    state: battle,
                    value: {
                        ...parameters,
                        attack: {
                            ...attack,
                            multiplier: attack.multiplier * (baseScale + blockScale * count),
                        },
                    },
                };
            },
        })
        .set(damage.sourceApplied, {
            id: "newborn-bloodline/vampirism",
            priority: 0,
            invoke(battle, { request, received }) {
                const source = request.source?.get(battle);
                if (source !== undefined && living(source) && received.amount > 0) {
                    const host = ref(source);
                    battle = heal(battle, {
                        source: host,
                        target: host,
                        parameters: { power: received.amount, multiplier: healScale },
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        });
}
