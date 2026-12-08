import assert from "node:assert/strict";
import { Hooks } from "../../dist/core/hook.js";
import { step } from "../../dist/core/battle/index.js";
import { attribute, vitality } from "./attribute.js";
import { spawn } from "./unit.js";

export function placeOperator(state, definition, tile) {
    return spawn(state, definition, tile, {
        occupancy: { tile, direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
}

export function target(state, position, overrides = {}, initial = {}) {
    return spawn(state, {
        id: "target", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        tags: { groups: [], filters: [] }, layer: { type: "GROUND" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(10000), offense: { attack: attribute(10) }, presence: {},
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        ...overrides,
    }, position, initial);
}

export function advanceTo(state, tick) {
    assert.ok(Number.isSafeInteger(tick) && tick >= state.tick, "invalid target tick");
    while (state.tick < tick) state = step(state, []);
    return state;
}

export function near(actual, expected, tolerance = 1e-7) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}
