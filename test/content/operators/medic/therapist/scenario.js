import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/medic/therapist/lumen/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/therapist/lumen/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";

export const x = { id: "uniequip_002_lumen", level: 3 };
export const y = { id: "uniequip_003_lumen", level: 3 };

export function medic(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 5, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return {
        ...placeOperator(battle([], { rows: 6 }), create(p), [1, 2]),
        attack: p.attributes.attack,
    };
}

export function ally(state, position, loss, layer = "GROUND") {
    const friend = target(state, position, { side: { value: "ALLY" }, layer: { type: layer } });
    return {
        ref: friend.ref,
        state: loss === 0 ? friend.state : injure(friend.state, friend.ref, loss),
    };
}

export function injure(state, target, power) {
    return damage.deal(
        state,
        damage.createRequest({
            source: null,
            target,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power } },
        }),
    ).state;
}

export const hp = (state, ref) => ref.get(state).vitality.health.hp;

export function nextHeal(state) {
    return advanceUntil(
        state,
        (current) => current.events.some((event) => event.type === "HEAL"),
        120,
    );
}
