// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bison/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/bison/unit.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { advance as advanceEffects, forHost } from "../../../../../dist/core/effect/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_bison", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
const placement = tile => ({ occupancy: { tile, direction: "RIGHT" }, facing: { direction: "RIGHT" } });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≈ ${expected}`);

function ally(state, position, profession = "GUARD", extra = []) {
    const definition = unit(1, {
        side: "ALLY", profession: { base: profession, sub: profession === "GUARD" ? "CENTURION" : profession === "MEDIC" ? "MEDIC" : null, extra }, tags: { groups: [], filters: [] },
        vitality: vitality(1000, { defense: attribute(100) }),
    }).definition;
    return spawn(state, definition, position);
}
function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null).state;
}

test("Bison resolves every X stage, E1 talent, potential and both skills", () => {
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).talent, null);
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4 }), /locked/);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.defense, 25);
    assert.equal(build({ potential: 5 }).talent.defense, 70);
    for (const [level, defense] of [[1, 50], [2, 60], [3, 80]]) {
        const p = build({ module: { ...moduleX, level } });
        assert.equal(p.talent.defense, defense);
        assert.equal(p.talent.allProfessions, level === 3);
        assert.equal(p.blockedDefense, 0.2);
    }
    assert.throws(() => build({ module: moduleX, trust: 99 }), /trust/);
    assert.equal(build({ skillIndex: 0 }).skill.defense, 1);
});

test("Bison X3 talent covers other professions, and S2 formation follows late arrivals", () => {
    for (const module of [null, moduleX]) {
        const p = build({ module });
        const rear = ally(fixtureBattle(), [2, 0], "MEDIC");
        const front = ally(rear.state, [4, 0]);
        const host = spawn(front.state, create(p), [3, 0], placement([3, 0]));
        let state = host.state;
        near(resolveDefense(state, rear.ref.get(state)), module === null ? 100 : 180);
        near(resolveDefense(state, front.ref.get(state)), 100);
        near(resolveDefense(state, host.ref.get(state)), p.attributes.defense + p.talent.defense);
        state = activate(state, host.ref);
        near(resolveTaunt(state, host.ref.get(state)), 1);
        near(resolveDefense(state, host.ref.get(state)), (p.attributes.defense + p.talent.defense) * 2.2);
        near(resolveDefense(state, front.ref.get(state)), 130);
        near(resolveDefense(state, rear.ref.get(state)), (module === null ? 100 : 180) * 1.3);
        const late = ally(state, [3, 1]);
        state = late.state;
        near(resolveDefense(state, late.ref.get(state)), 130);
        assert.deepEqual(host.ref.get(state).range.tiles, []);
        const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
        assert.equal(actions.start(state, attack).value, null);
        state = skills.advance({ ...state, tick: p.skill.durationTicks }, host.ref);
        near(resolveDefense(state, late.ref.get(state)), 100);
        near(resolveDefense(state, front.ref.get(state)), 100);
        near(resolveTaunt(state, host.ref.get(state)), 0);
        assert.deepEqual(host.ref.get(state).range.tiles, p.range);
        state = remove(state, host.ref, { reason: "RETREAT" });
        near(resolveDefense(state, rear.ref.get(state)), 100);
    }
});

test("Bison talent matches base professions rather than extra professions", () => {
    for (const [module, profession] of [[null, "MEDIC"], [moduleX, "TOKEN"]]) {
        const rear = ally(fixtureBattle(), [2, 0], profession, ["GUARD"]);
        const host = spawn(rear.state, create(build({ module })), [3, 0], placement([3, 0]));
        near(resolveDefense(host.state, rear.ref.get(host.state)), 100);
    }
});

test("Bison's ordinary release scales only up to 1.1 of authored time", () => {
    const host = spawn(fixtureBattle(), create(build()), [3, 0], placement([3, 0]));
    const enemy = spawn(host.state, unit(1, { blockable: { volume: 1, restrictions: [] } }).definition, [3.5, 0]);
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    state = update(state, host.ref, actions.setIntervalContribution({
        id: "long-period", group: null, value: [modifier({ multiplier: 2 })],
    }));
    state = advanceActions(state);
    for (let tick = 1; tick < 18; tick++) state = advanceActions({ ...state, tick });
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    state = advanceActions({ ...state, tick: 18 });
    assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
});

test("Bison X defense follows blocking and S1 retains attack mode", () => {
    const p = build({ skillIndex: 0, module: moduleX });
    const host = spawn(fixtureBattle(), create(p), [3, 0], placement([3, 0]));
    const enemy = spawn(host.state, unit(1, { blockable: { volume: 1, restrictions: [] } }).definition, [3.5, 0]);
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    near(resolveDefense(state, host.ref.get(state)), (p.attributes.defense + p.talent.defense) * 1.2);
    state = activate(state, host.ref);
    near(resolveDefense(state, host.ref.get(state)), (p.attributes.defense + p.talent.defense) * 2.2);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    assert.notEqual(actions.start(state, attack).value, null);
});


test("Bison cross cover protects a rear guard; S2 interrupts an actual attack and restores it after expiration", () => {
    const p = build();
    const rear = ally(fixtureBattle(), [2, 0], "GUARD");
    const host = spawn(rear.state, create(p), [3, 0], placement([3, 0]));
    const enemy = spawn(host.state, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [3.5, 0]);
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    near(resolveDefense(state, rear.ref.get(state)), 150);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    assert.notEqual(started.value, null);
    state = activate(started.state, host.ref);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    near(resolveDefense(state, rear.ref.get(state)), 195);
    state = skills.advance({ ...state, tick: p.skill.durationTicks }, host.ref);
    assert.notEqual(actions.start(state, attack).value, null);
    near(resolveDefense(state, rear.ref.get(state)), 150);
});

test("Bison removes a departed recipient's contribution immediately and reattaches only at aura refresh", () => {
    const p = build();
    const rear = spawn(fixtureBattle(), {
        ...unit(1, {
            side: "ALLY", profession: { base: "GUARD", sub: "CENTURION", extra: [] }, tags: { groups: [], filters: [] },
            vitality: vitality(1000, { defense: attribute(100) }),
        }).definition,
        presence: {},
    }, [2, 0]);
    const host = spawn(rear.state, create(p), [3, 0], placement([3, 0]));
    let state = host.state;
    near(resolveDefense(state, rear.ref.get(state)), 150);
    const children = () => forHost(state, rear.ref).filter(effect => effect.definition.id === "bison/cross-cover/recipient").toArray();
    assert.equal(children().length, 1);

    state = update(state, rear.ref, appear([4, 0]));
    near(resolveDefense(state, rear.ref.get(state)), 100);
    state = advanceEffects({ ...state, tick: 1 });
    assert.equal(children().length, 0);

    state = update(state, rear.ref, appear([2, 0]));
    near(resolveDefense(state, rear.ref.get(state)), 100);
    state = advanceEffects({ ...state, tick: 2 });
    near(resolveDefense(state, rear.ref.get(state)), 150);
    state = advanceEffects({ ...state, tick: 3 });
    assert.equal(children().length, 1);
});
