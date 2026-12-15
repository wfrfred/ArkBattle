// Contract: [Zima the Raging Tide](../../../../../../../docs/content/operators/guard/earthshaker/zima-the-raging-tide.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/earthshaker/zima-the-raging-tide/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/earthshaker/zima-the-raging-tide/unit.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { isBound, isSluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update, setPosition } from "../../../../../dist/core/unit/index.js";
import { base, hp, released } from "./scenario.js";

function setup(configuration, highlands = []) {
    const parameters = resolve({ ...base, ...configuration }, tables);
    let state = battle([], { rows: 7 });
    for (const tile of highlands) {
        state = updateTile(state, tile, { ...getTile(state.battlefield.map, tile).state, elevation: "HIGHLAND", placement: "NONE" });
    }
    return { ...placeOperator(state, create(parameters), [2, 2]), parameters };
}

test("X3 amplifies the direct list before defense and only trait splash receives Fury after defense", () => {
    const host = setup({ module: { id: "uniequip_002_headb2", level: 3 } }, [[3, 3]]);
    const primary = target(host.state, [3, 2]);
    const attack = host.parameters.attributes.attack;
    const secondary = target(primary.state, [4, 2], { vitality: vitality(10000, { defense: attribute(120) }) });
    const third = target(secondary.state, [2, 2]);
    const hit = advanceUntil(third.state, released, 29);
    near(10000 - hp(hit, secondary.ref), (attack * 1.15 * 0.5 - 120) * 1.4);
    const after = advanceTo(hit, hit.tick + 3);
    near(hp(hit, primary.ref) - hp(after, primary.ref), attack * 0.24 * 1.15);
    assert.ok(isSluggish(after, primary.ref));
    const switched = advanceTo(chargeAndRequest(hit, host.ref, 30), hit.tick + 3);
    near(hp(hit, primary.ref) - hp(switched, primary.ref), attack * 1.78 * 0.24);
    const far = target(primary.state, [3, 4]);
    const last = target(far.state, [4, 3]);
    const opposite = advanceTo(last.state, 32);
    near(10000 - hp(opposite, far.ref), attack * 0.24);
});

test("Adjacent highlands each apply a separate hit against the same defense", () => {
    const host = setup({ potential: 5 }, [[3, 3], [4, 2]]);
    const main = target(host.state, [3, 2]);
    const shared = target(main.state, [4, 3], { vitality: vitality(10000, { defense: attribute(100) }) });
    const after = advanceTo(shared.state, 32);
    near(10000 - hp(after, shared.ref), 2 * (host.parameters.attributes.attack * 0.27 - 100));
});

test("E1 highland damage has an independent source path even when the normal hit fails", () => {
    const host = setup({ elite: 1, level: 60, skillLevel: 7 }, [[3, 3]]);
    const state = update(host.state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "test/blind", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const victim = target(state, [3, 2], {
        hooks: Hooks.empty().set(targetApplied, {
            id: "test/wave", priority: 0,
            invoke(state, { request }) {
                assert.equal(request.source, host.ref);
                assert.equal(request.killer, null);
                assert.equal(request.attackHit, null);
                assert.equal(request.applyWay, "NONE");
                assert.equal(request.attackType, "SPLASH");
                return { state, value: undefined };
            },
        }),
    });
    const after = advanceTo(victim.state, 32);
    near(10000 - hp(after, victim.ref), host.parameters.attributes.attack * 0.24);
    assert.ok(!isSluggish(after, victim.ref));
});

test("Tide includes Zima and late operators, doubling only the student team during the activation", () => {
    const host = setup({ potential: 3 });
    const ally = (state, groups) => target(state, [0, 1], {
        side: { value: "ALLY" }, tags: { groups, filters: [] },
        profession: { base: "VANGUARD", sub: "PIONEER", extra: [] },
        vitality: vitality(10000, { defense: attribute(100) }),
    });
    const ursus = ally(host.state, ["ursus"]);
    const state = chargeAndRequest(ursus.state, host.ref, 30);
    const student = ally(state, ["ursus", "student"]);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 1.86);
    near(resolveDefense(state, ursus.ref.get(state)), 118);
    near(resolveAttack(student.state, student.ref.get(student.state)), 13.6);
    const ended = skills.finish(student.state, host.ref.get(state).skill.activation.ref);
    near(resolveDefense(ended, student.ref.get(ended)), 100);
});

test("S2 counts overlapping highlands with empty crosses, then switches on the second successful startup", () => {
    const host = setup({ skillIndex: 1 }, [[4, 3], [4, 1]]);
    const main = target(host.state, [3, 2]);
    let state = advanceUntil(main.state, released, 29);
    assert.equal(host.ref.get(state).skill.sp.value, 38);
    state = skills.modify(state, host.ref, 12, false).state;
    state = advanceTo(state, state.tick + 10);
    assert.equal(host.ref.get(state).skill.activation, null);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
    state = advanceUntil(state, s => host.ref.get(s).skill.activation, 7);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "TIME");
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 2.18);
    state = advanceUntil(state, released, 22);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    state = skills.modify(state, host.ref, 50, false).state;
    state = advanceUntil(state, s => host.ref.get(s).skill.activation, 17);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "INFINITE");
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 3.08);
});

test("S3 starts empty and rebuilds each hammer around the front tile with one hit sample", () => {
    const host = setup({ skillIndex: 2 });
    let state = chargeAndRequest(host.state, host.ref, 27);
    state = update(state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "test/blind", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    for (const tick of [33, 84]) {
        state = advanceUntil(state, released, 53);
        assert.equal(state.tick - 1, tick);
    }
    const main = target(state, [3.45, 2], { vitality: vitality(50000) });
    const edge = target(main.state, [1.55, 2], { vitality: vitality(50000) });
    state = advanceUntil(edge.state, released, 50);
    assert.equal(state.tick - 1, 133);
    const power = host.parameters.attributes.attack * 2.88;
    near(50000 - hp(state, main.ref), power * 2.4);
    near(50000 - hp(state, edge.ref), power * 1.2 * 1.24);
    state = update(state, main.ref, setPosition([6, 2]));
    for (const tick of [182, 233]) {
        state = advanceUntil(state, released, 53);
        assert.equal(state.tick - 1, tick);
    }
    near(50000 - hp(state, main.ref), power * 2.4);
    near(50000 - hp(state, edge.ref), host.parameters.attributes.attack * (2.88 + 3.18 + 3.48) * 1.2 * 1.24);
    assert.equal(host.ref.get(advanceTo(state, 277)).skill.sp.value, 0);
    state = advanceTo(state, 278);
    assert.equal(host.ref.get(state).skill.activation, null);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
});

test("S3 highlands merge two paths per hammer and stop on retreat", () => {
    const host = setup({ skillIndex: 2 }, [[4, 3], [4, 4], [5, 3], [5, 4]]);
    const far = target(host.state, [6, 4], { vitality: vitality(50000) });
    let state = chargeAndRequest(far.state, host.ref, 27);
    state = advanceTo(state, 144);
    assert.equal(hp(state, far.ref), 50000);
    const after = advanceTo(state, 145);
    near(50000 - hp(after, far.ref), host.parameters.attributes.attack * 2.88 * 0.84);
    assert.ok(isBound(after, far.ref));
    assert.ok(!isSluggish(after, far.ref));
    const fourth = advanceTo(after, 194);
    near(hp(after, far.ref) - hp(fourth, far.ref), host.parameters.attributes.attack * 3.18 * 0.84);
    state = remove(advanceTo(after, 190), host.ref, { reason: "RETREAT" });
    assert.equal(hp(advanceTo(state, 200), far.ref), hp(after, far.ref));
});
