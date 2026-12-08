// Contract: [Bison](../../../../../docs/content/operators/defender/protector/bison.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bison/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/bison/unit.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { battle } from "../../../../helpers/battle.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { placeOperator, target, near, advanceTo, chargeAndActivate } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_bison", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);

function ally(state, position, profession = "GUARD", extra = []) {
    return target(state, position, {
        side: { value: "ALLY" }, profession: { base: profession, sub: profession === "GUARD" ? "CENTURION" : profession === "MEDIC" ? "MEDIC" : null, extra }, tags: { groups: [], filters: [] },
        vitality: vitality(1000, { defense: attribute(100) }),
    });
}
function activate(state, host) {
    return chargeAndActivate(state, host, 100).state;
}

test("Bison cross-cover talent scales with elite, potential and X upgrades", () => {
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).talent, null);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.defense, 25);
    assert.equal(build({ potential: 5 }).talent.defense, 70);
    for (const [level, defense] of [[1, 50], [2, 60], [3, 80]]) {
        const p = build({ module: { ...moduleX, level } });
        assert.equal(p.talent.defense, defense);
        assert.equal(p.talent.allProfessions, level === 3);
    }
});

test("Bison X3 talent covers other professions, and S2 formation follows late arrivals", () => {
    const p = build({ module: moduleX });
    const rear = ally(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), [2, 0], "MEDIC");
    const front = ally(rear.state, [4, 0]);
    const host = placeOperator(front.state, create(p), [3, 0]);
    let state = host.state;
    near(resolveDefense(state, rear.ref.get(state)), 180);
    near(resolveDefense(state, front.ref.get(state)), 100);
    near(resolveDefense(state, host.ref.get(state)), p.attributes.defense + 80);
    state = activate(state, host.ref);
    near(resolveTaunt(state, host.ref.get(state)), 1);
    near(resolveDefense(state, host.ref.get(state)), (p.attributes.defense + 80) * 2.2);
    near(resolveDefense(state, front.ref.get(state)), 130);
    near(resolveDefense(state, rear.ref.get(state)), 180 * 1.3);
    const late = ally(state, [3, 1]);
    state = late.state;
    near(resolveDefense(state, late.ref.get(state)), 130);
    assert.deepEqual(host.ref.get(state).range.tiles, []);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    assert.equal(actions.start(state, attack).value, null);
    state = advanceTo(state, p.skill.durationTicks + 1);
    near(resolveDefense(state, late.ref.get(state)), 100);
    near(resolveDefense(state, front.ref.get(state)), 100);
    near(resolveTaunt(state, host.ref.get(state)), 0);
    assert.deepEqual(host.ref.get(state).range.tiles, p.range);
    state = remove(state, host.ref, { reason: "RETREAT" });
    near(resolveDefense(state, rear.ref.get(state)), 100);
});

test("Bison talent matches base professions rather than extra professions", () => {
    for (const [module, profession] of [[null, "MEDIC"], [moduleX, "TOKEN"]]) {
        const rear = ally(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), [2, 0], profession, ["GUARD"]);
        const host = placeOperator(rear.state, create(build({ module })), [3, 0]);
        near(resolveDefense(host.state, rear.ref.get(host.state)), 100);
    }
});

test("Bison's ordinary release scales only up to 1.1 of authored time", () => {
    const host = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(build()), [3, 0]);
    const enemy = target(host.state, [3.5, 0], { blockable: { volume: 1, restrictions: [] } });
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    state = update(state, host.ref, actions.setIntervalContribution({
        id: "long-period", group: null, value: [modifier({ multiplier: 2 })],
    }));
    state = advanceTo(state, 18);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = step(state, []);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - build().attributes.attack);
});

test("Bison S1 adds defense to its own cross-cover and X contributions without stopping attacks", () => {
    const p = build({ skillIndex: 0, module: moduleX });
    const host = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(p), [3, 0]);
    const enemy = target(host.state, [3.5, 0], { blockable: { volume: 1, restrictions: [] } });
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    state = activate(state, host.ref);
    near(resolveDefense(state, host.ref.get(state)), (p.attributes.defense + 80) * 2.2);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    assert.notEqual(actions.start(state, attack).value, null);
});


test("Bison cross cover protects a rear guard; S2 interrupts an actual attack and restores it after expiration", () => {
    const p = build();
    const rear = ally(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), [2, 0], "GUARD");
    const host = placeOperator(rear.state, create(p), [3, 0]);
    const enemy = target(host.state, [3.5, 0], { blockable: { volume: 1, restrictions: [] } });
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    near(resolveDefense(state, rear.ref.get(state)), 150);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    assert.notEqual(started.value, null);
    state = activate(started.state, host.ref);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    near(resolveDefense(state, rear.ref.get(state)), 195);
    state = advanceTo(state, p.skill.durationTicks + 1);
    assert.ok(host.ref.get(state).action.actions.get("normal-attack").execution);
    near(resolveDefense(state, rear.ref.get(state)), 150);
});

test("Bison removes a departed recipient's contribution immediately and reattaches only at aura refresh", () => {
    const p = build();
    const rear = ally(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), [2, 0]);
    const host = placeOperator(rear.state, create(p), [3, 0]);
    let state = host.state;
    near(resolveDefense(state, rear.ref.get(state)), 150);
    const children = () => forHost(state, rear.ref).filter(effect => effect.definition.id === "bison/cross-cover/recipient").toArray();
    assert.equal(children().length, 1);

    state = update(state, rear.ref, appear([4, 0]));
    near(resolveDefense(state, rear.ref.get(state)), 100);
    state = step(state, []);
    assert.equal(children().length, 0);

    state = update(state, rear.ref, appear([2, 0]));
    near(resolveDefense(state, rear.ref.get(state)), 100);
    state = step(state, []);
    near(resolveDefense(state, rear.ref.get(state)), 150);
    state = step(state, []);
    assert.equal(children().length, 1);
});
