// Contract: [Mitm](../../../../../../../docs/content/operators/vanguard/tactician/mitm.md).
import { account } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveDefense, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deploy, mod, setup, wrecks } from "./scenario.js";

function capacity(unit) { return resolveCapacity(unit.definition.blocker, unit.blocker); }

test("S1 grants DP at cast start, explodes with the blocked-target multiplier at release, then produces independent wrecks on empty adjacent tiles", () => {
    let { state, owner, tokenCard, p } = setup({ module: mod });
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    const enemy = target(placed.state, [3, 1], { blockable: { volume: 1, restrictions: [] } });
    const neighbor = target(enemy.state, [4, 1], { blockable: { volume: 1, restrictions: [] } });
    state = step(neighbor.state, []);
    const balance = account(state).dp.balance;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance + 6);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = advanceUntil(state, current => car.get(current).targetable.category === "DEVICE", 15);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - p.attributes.attack * p.skill.damageScale * p.blockedScale);
    near(neighbor.ref.get(state).vitality.health.hp, 10000 - p.attributes.attack * p.skill.damageScale);
    assert.equal(wrecks(state).length, 0);
    state = step(state, []);
    const spawned = wrecks(state);
    assert.deepEqual(spawned.map(unit => unit.occupancy.tile).sort(), [[3, 0], [3, 2], [4, 1]]);
    const wreck = spawned.find(unit => unit.position[0] === 4).ref;
    const unit = wreck.get(state);
    near(resolveMaxHp(unit.definition.vitality, unit.vitality), p.car.attributes.maxHp * 0.7);
    assert.equal(unit.action, undefined);
    assert.equal(blockerOf(state, neighbor.ref), wreck);
    assert.equal(resolveTaunt(state, neighbor.ref.get(state)), 1);
    state = retreat(state, wreck);
    assert.equal(wreck.get(state), undefined);
});

test("S1 without a deployed main car still pays and performs its DP cast", () => {
    let { state, owner, p } = setup();
    const balance = account(state).dp.balance;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceUntil(state, current => owner.get(current).skill.activation === null, 35);
    assert.equal(account(state).dp.balance, balance + 6);
    assert.equal(wrecks(state).length, 0);
});

test("S2 doubles the live car's capacity without healing, loses defense on fake death and stops paying on cancellation", () => {
    let { state, owner, tokenCard, p } = setup({ skillIndex: 1 });
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    state = damage(placed.state, { attackHit: null, source: null, target: car, parameters: parameters(100, "TRUE") }).state;
    const hp = car.get(state).vitality.health.hp;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceUntil(state, current => owner.get(current).skill.activation !== null, 10);
    assert.equal(capacity(car.get(state)), 2);
    near(resolveDefense(state, car.get(state)), p.car.attributes.defense * (1 + p.skill.defense));
    assert.equal(car.get(state).vitality.health.hp, hp);
    assert.deepEqual(car.get(state).range.tiles, []);
    state = retreat(state, car);
    assert.equal(capacity(car.get(state)), 0);
    near(resolveDefense(state, car.get(state)), p.car.attributes.defense);
    const active = owner.get(state).skill.activation;
    const balance = account(state).dp.balance;
    state = advanceTo(state, active.startedAtTick + 39);
    state = skills.cancel(state, active.ref, "TEST");
    state = advanceTo(state, active.duration.endsAtTick + 1);
    assert.equal(account(state).dp.balance, balance + 1);
});

test("S2 retains its opening point Ref without applying defense after refresh, pays twelve phased DP installments and self-destructs the refreshed car at its end", () => {
    let { state, owner, tokenCard, p } = setup({ skillIndex: 1 });
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    state = retreat(placed.state, car);
    state = advanceTo(state, p.car.refreshTicks - 10);
    const balance = account(state).dp.balance;
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceUntil(state, current => owner.get(current).skill.activation !== null, 10);
    const started = owner.get(state).skill.activation.startedAtTick;
    assert.equal(car.get(state).targetable.category, "DEVICE");
    state = advanceTo(state, started + 38);
    assert.equal(account(state).dp.balance, balance);
    assert.equal(car.get(state).targetable.category, "DEFAULT");
    assert.equal(capacity(car.get(state)), 1);
    near(resolveDefense(state, car.get(state)), p.car.attributes.defense);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance + 1);
    state = advanceTo(state, started + 76);
    assert.equal(account(state).dp.balance, balance + 2);
    state = advanceTo(state, started + p.skill.durationTicks);
    assert.equal(account(state).dp.balance, balance + 11);
    state = step(state, []);
    assert.equal(account(state).dp.balance, balance + 12);
    assert.equal(car.get(state).targetable.category, "DEVICE");
});

test("S2 does not self-destruct a car deployed after activation when the skill finishes", () => {
    let { state, owner, tokenCard, p } = setup({ skillIndex: 1 });
    state = chargeAndRequest(state, owner, p.skill.sp.cost.default);
    state = advanceUntil(state, current => owner.get(current).skill.activation !== null, 10);
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    state = placed.state;
    const active = owner.get(state).skill.activation;
    state = advanceTo(state, active.duration.endsAtTick + 1);
    assert.equal(car.get(state).targetable.category, "DEFAULT");
});
