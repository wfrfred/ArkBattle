import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { activationEnded } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    isAlive,
    resolveMaxHp,
} from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";

export function hooks(ratio: number | null): Hooks {
    if (ratio === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(activationEnded, {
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
