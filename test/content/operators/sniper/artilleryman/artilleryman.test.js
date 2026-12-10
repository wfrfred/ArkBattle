// Contract: [Artilleryman](../../../../../docs/content/operators/sniper/artilleryman/README.md#分支验收).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleY = { id: "uniequip_002_meteo", level: 3 };
function setup(config = {}, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle([], { rngState }), create(parameters), [2,1]), parameters };
}
function enemy(state, position, layer = "GROUND", taunt = 0, defense = 0) {
    return target(state, position, {
        layer: { type: layer },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        vitality: vitality(10000, { defense: attribute(defense) }),
    });
}
function hit(state) {
    return advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 150);
}

function launched(state, id = "projectile_meteo_s2") {
    const shot = current => projectiles.all(current).find(p => p.definition.id === id);
    if (shot(state) === undefined) state = advanceUntil(state, current => shot(current) !== undefined, 80);
    return { state, ref: shot(state).ref };
}

test("Meteorite's ordinary projectile retains cached ATK but loses module penetration after retreat", () => {
    const host = setup({ module: moduleY }, 8);
    const target = enemy(host.state, [4,1], "GROUND", 0, 500);
    const { state } = launched(target.state, "projectile_meteo");
    const base = host.parameters.attributes.attack * (1 + host.parameters.talent.attack);
    const inField = hit(state);
    const withdrawn = hit(remove(state, host.ref, {reason: "RETREAT"}));
    const amount = result => result.events.find(e => e.type === "DAMAGE").amount;
    assert.ok(Math.abs(amount(inField) - (base - 400)) < 1e-6);
    assert.ok(Math.abs(amount(withdrawn) - (base - 500)) < 1e-6);
    assert.equal(target.ref.get(withdrawn).vitality.health.hp, 10000 - amount(withdrawn));
});
