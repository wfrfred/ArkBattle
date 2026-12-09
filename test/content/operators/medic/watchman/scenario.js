import { create } from "../../../../../dist/content/operators/medic/watchman/taraxacum/unit.js";
import { resolve } from "../../../../../dist/content/operators/medic/watchman/taraxacum/parameters.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

export function medic(state = battle([], { rows: 5 }), skillIndex = 0, tile = [2, 2]) {
    const parameters = resolve({
        elite: 2, level: 80, potential: 5, trust: 100, module: null, skillIndex, skillLevel: 10,
    }, tables);

    return { parameters, ...placeOperator(state, create(parameters), tile) };
}

export function ally(state, tile, definition, rule = blocker.ground, layer = "GROUND") {
    return target(state, tile, {
        side: { value: "ALLY" },
        layer: { type: layer },
        blocker: { ...definition.blocker, rule },
    });
}

export function hit(state, receiver, power, type = "TRUE") {
    const request = damage.createRequest({
        attackHit: null,
        source: null,
        target: receiver,
        applyWay: "NONE",
        parameters: { type, attack: { power } },
    });

    return damage.applyDamage(request, damage.calculateDamage(state, request, null), null).state;
}

export const hp = (state, reference) => reference.get(state).vitality.health.hp;
