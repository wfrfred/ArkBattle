import { target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { forHost } from "../../../../../dist/core/effect/index.js";

export const base = { elite: 2, level: 90, potential: 1, skillLevel: 10, trust: 100, module: null };

export function ally(state, position, overrides = {}) {
    return target(state, position, {
        side: { value: "ALLY" },
        profession: { base: "GUARD", sub: "FIGHTER", extra: [] },
        targetable: {
            category: "DEFAULT",
            hatred: "CREATION_ORDER",
            taunt: attribute(0, -2, 2),
            restrictions: [],
        },
        vitality: vitality(1000),
        ...overrides,
    });
}
export function hit(state, target, power, source = null, type = "TRUE", nature = "DAMAGE") {
    return damage(state, {
        target,
        source,
        attackHit: null,
        nature,
        parameters: parameters(power, type),
    }).state;
}
export function hp(state, target) {
    return target.get(state).vitality.health.hp;
}
export function protection(state, target) {
    return forHost(state, target).find(
        (e) => e.definition.id === "protection/shelter" && e.lifecycle === "ACTIVE",
    )?.groupPriority;
}
