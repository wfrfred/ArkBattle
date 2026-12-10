// Contract: [Meteorite](../../../../../docs/content/operators/sniper/artilleryman/meteorite.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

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

function activateS2(state, host) {
    return step(modify(state, host, 20, true).state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

test("Meteorite S1 expands radius and samples one ATK bonus across all struck targets", () => {
    const host = setup({}, 8);
    const main = enemy(host.state, [4,1], "GROUND", 2, 200);
    const side = enemy(main.state, [5.75,1], "AIR", 0, 200);
    const distant = enemy(side.state, [6.5,1], "GROUND", 0, 200);
    const fueled = modify(distant.state, host.ref, 3, false).state;
    const state = hit(fueled);
    const damage = state.events.filter(e => e.type === "DAMAGE");
    assert.equal(damage.length, 2);
    assert.equal(damage[0].targetUnitId, main.ref.id);
    assert.equal(damage[1].targetUnitId, side.ref.id);
    assert.equal(damage[0].amount, damage[1].amount);
    const expected = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(damage[0].amount - (expected * 1.6 - 200)) < 1e-6);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);
});

test("Meteorite S2 prefers air, reduces DEF before damage, and waits for its shell", () => {
    const host = setup({ skillIndex: 1 });
    let state = modify(host.state, host.ref, 20, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    assert.equal(host.ref.get(state).skill.sp.value, 20);
    const ground = enemy(state, [3,1], "GROUND", 2, 500);
    const air = enemy(ground.state, [5,1], "AIR", 0, 500);
    const nearby = enemy(air.state, [5.7,1], "GROUND", 0, 500);
    state = step(nearby.state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    const shot = launched(state);
    const activation = host.ref.get(shot.state).skill.activation.ref;
    state = projectiles.setMoveContribution(shot.state, shot.ref, { id: "hold", group: null, value: 0 });
    state = advanceTo(state, state.tick + 40);
    assert.equal(activation.get(state).lifecycle, "ACTIVE");
    assert.equal(modify(state, host.ref, 1, false).value.type, "REJECTED");
    state = hit(projectiles.removeMoveContribution(state, shot.ref, "hold"));
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.equal(hits.length, 2);
    assert.equal(hits[0].targetUnitId, air.ref.id);
    assert.equal(resolveDefense(state, air.ref.get(state)), 170);
    assert.equal(resolveDefense(state, nearby.ref.get(state)), 170);
    const expected = host.parameters.attributes.attack * 3;
    assert.ok(Math.abs(hits[0].amount - (expected - 170)) < 1e-6);
    assert.equal(forHost(state, ground.ref).some(e => e.definition.id === "meteorite/high-explosive-shell"), false);
    state = step(state, []);
    assert.equal(activation.get(state), undefined);

});

test("Meteorite S2 clearance hits only the living main target and leaves an older ordinary shell alone", () => {
    const host = setup({ skillIndex: 1 });
    const main = enemy(host.state, [5,1], "GROUND", 2, 500);
    const nearby = enemy(main.state, [5.7,1], "GROUND", 0, 500);
    const ordinary = launched(nearby.state, "projectile_meteo");
    const held = projectiles.setMoveContribution(ordinary.state, ordinary.ref, {id:"hold",group:null,value:0});
    const shot = launched(activateS2(held, host.ref));
    const skill = host.ref.get(shot.state).skill.activation.ref;
    const cast = host.ref.get(shot.state).action.actions.get("meteorite/cast-high-explosive").execution.ref;
    const state = actions.cancel(shot.state, cast, "INTERRUPTED");
    assert.equal(shot.ref.get(state), undefined);
    assert.equal(skill.get(state), undefined);
    assert.equal(cast.get(state), undefined);
    assert.equal(ordinary.ref.get(state).lifecycle, "ACTIVE");
    const hits = state.events.filter(e=>e.type==="DAMAGE");
    assert.equal(hits.length, 1);
    assert.equal(hits[0].targetUnitId, main.ref.id);
    assert.ok(main.ref.get(state).vitality.health.hp < 10000);
    assert.equal(resolveDefense(state, main.ref.get(state)), 170);
    assert.equal(nearby.ref.get(state).vitality.health.hp, 10000);
    assert.equal(resolveDefense(state, nearby.ref.get(state)), 500);
});
