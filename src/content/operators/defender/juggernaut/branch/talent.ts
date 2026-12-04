import { create as modifier } from "../../../../../core/common/modifier.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    activationStarted,
    activationEnded,
} from "../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    setContribution,
    removeContribution,
    isAlive,
    resolveMaxHp,
} from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update } from "../../../../../core/unit/index.js";

export function hooks(ratio: number | null, moduleDefense: number | null): Hooks {
    const result = moduleDefense === null ? Hooks.empty() : defenseHooks(moduleDefense);
    if (ratio === null) {
        return result;
    }

    return result.set(activationEnded, {
        id: "branch/first-aid",
        priority: 0,
        invoke(battle, { host }) {
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || !hasVitality(owner) || !isAlive(owner)) {
                return { state: battle, value: undefined };
            }

            const target = ref(owner);
            const power = ratio * resolveMaxHp(owner.definition.vitality, owner.vitality);
            const request: healing.Request = {
                source: target,
                target,
                parameters: { power, multiplier: 1 },
            };

            return {
                state: healing.applyHealing(
                    request,
                    healing.calculateHealing(battle, request, null),
                    null,
                ).state,
                value: undefined,
            };
        },
    });
}

function defenseHooks(defense: number): Hooks {
    const id = "branch/module-skill-defense";
    const bonus = setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = removeContribution("defense", id);

    return Hooks.empty()
        .set(activationStarted, {
            id,
            priority: 0,
            invoke(battle, { host, event }) {
                const owner = host.get(battle);

                return {
                    state:
                        owner?.lifecycle === "ACTIVE" &&
                        hasVitality(owner) &&
                        event.ref.get(battle)?.lifecycle === "ACTIVE"
                            ? update(battle, ref(owner), bonus)
                            : battle,
                    value: undefined,
                };
            },
        })
        .set(activationEnded, {
            id,
            priority: 1,
            invoke(battle, { host }) {
                const owner = host.get(battle);

                return {
                    state:
                        owner !== undefined &&
                        hasVitality(owner) &&
                        owner.skill.activation?.lifecycle !== "ACTIVE"
                            ? update(battle, ref(owner), clear)
                            : battle,
                    value: undefined,
                };
            },
        });
}
