// Contract: [Blue Poison](../../../../../docs/content/operators/sniper/marksman/blue-poison.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/sniper/marksman/blue-poison/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/blue-poison/parameters.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";

const base = {
    elite: 2, level: 70, potential: 1, trust: 100,
    skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_bluep", level: 3 },
};

function setup(configuration = {}) {
    const parameters = resolve({ ...base, ...configuration }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}

function hitFor(target, type) {
    return e => e.type === "DAMAGE" && e.targetUnitId === target.id && e.damageType === type;
}

test("Blue Poison S1 refreshes existing poison while doubling the new target's poison", () => {
    const host = setup();
    const first = target(host.state, [3, 1], { layer: { type: "AIR" } });
    const physical = hitFor(first.ref, "PHYSICAL");
    const poisoned = advanceUntil(first.state, state => state.events.some(physical), 60);

    const second = target(poisoned, [3, 1], { layer: { type: "AIR" } });
    const fueled = modify(second.state, host.ref, host.parameters.skill.cost, false).state;
    const volley = advanceUntil(fueled, state => state.events.some(hitFor(second.ref, "PHYSICAL")), 60);
    assert.equal(volley.events.filter(e => e.type === "DAMAGE" && e.damageType === "PHYSICAL").length, 2);
    near(volley.events.find(physical).amount, host.parameters.attributes.attack * host.parameters.skill.scale);
    near(volley.events.find(hitFor(second.ref, "PHYSICAL")).amount, host.parameters.attributes.attack * host.parameters.skill.scale);

    const firstPulse = advanceUntil(volley, state => state.events.some(hitFor(first.ref, "ARTS")), 30);
    near(firstPulse.events.find(hitFor(first.ref, "ARTS")).amount, host.parameters.talent.damage);
    const secondPulse = advanceUntil(firstPulse, state => state.events.some(hitFor(second.ref, "ARTS")), 30);
    near(secondPulse.events.find(hitFor(second.ref, "ARTS")).amount, host.parameters.talent.damage * host.parameters.skill.scale);
});

test("Blue Poison S2 mastery fires once at three targets then repeats only the primary", () => {
    const host = setup({ skillIndex: 1, module: null });
    const ground = target(host.state, [3, 1]);
    const flying = target(ground.state, [3, 1], { layer: { type: "AIR" } });
    const other = target(flying.state, [3, 1]);
    const excluded = target(other.state, [3, 1]);
    const active = chargeAndActivate(excluded.state, host.ref, host.parameters.skill.cost).state;
    const firstVolley = advanceUntil(active, state => state.events.some(e => e.type === "DAMAGE"), 60);
    const hits = firstVolley.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(hits.map(e => e.targetUnitId), [flying.ref.id, ground.ref.id, other.ref.id]);
    for (const hit of hits) {
        near(hit.amount, host.parameters.attributes.attack * (1 + host.parameters.skill.attack));
    }
    const secondVolley = advanceUntil(firstVolley, state => state.events.some(e => e.type === "DAMAGE"), 30);
    const repeated = secondVolley.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(repeated.map(e => e.targetUnitId), [flying.ref.id]);
    assert.ok(repeated[0].tick > hits[0].tick);
});
