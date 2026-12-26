// Contract: [帕拉斯](../../../../../../../docs/content/operators/guard/instructor/pallas.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/guard/instructor/pallas/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/instructor/pallas/unit.js";
import { calculateOffset } from "../../../../../dist/core/battle/blocking/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { dodge, healFree } from "../../../../../dist/core/effects/protection/index.js";
import { ground, resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { finish, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const x = { id: "uniequip_002_pallas", level: 3 };
const y = { id: "uniequip_003_pallas", level: 3 };
const initial = { source: null, scopes: [], enabled: true, resistable: false, durable: false, expiration: { type: "INFINITE" } };
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const attack = (state, ref) => resolveAttack(state, ref.get(state));
const capacity = (state, ref) => {
    const unit = ref.get(state);
    return resolveCapacity(unit.definition.blocker, unit.blocker);
};
const released = state => state.events.some(e => e.type === "ACTION_RELEASED");
const wound = (state, target, amount) => damage(state, {
    source: null, target, attackHit: null, parameters: parameters(amount, "TRUE"),
}).state;

function setup(skillIndex, module = null) {
    const p = resolve({ elite: 2, level: 90, potential: 5, trust: 100, skillIndex, skillLevel: 10, module }, tables);
    return { ...placeOperator(battle(), create(p), [1, 1]), p };
}

function minos(state, tile) {
    return target(state, tile, {
        side: { value: "ALLY" }, tags: { groups: ["minos"], filters: [] },
        profession: { base: "SNIPER", sub: "MARKSMAN", extra: [] },
        occupancy: { slot: "OCCUPANT" }, vitality: vitality(1000, { defense: attribute(100) }),
        blocker: { capacity: 0, rule: ground, calculateOffset, restrictions: [] },
    }, { occupancy: { tile, direction: "RIGHT" } });
}

test("Pallas S1 refunds a lost target before release, but a lethal first hit spends the skill and never redirects", () => {
    const source = setup(0);
    const enemy = target(source.state, [2, 1], { vitality: vitality(100) });
    const charged = modify(enemy.state, source.ref, source.p.skill.sp.cost.default, false).state;
    const started = advanceTo(charged, 2);
    assert.equal(source.ref.get(started).skill.sp.value, 0);
    const lost = advanceTo(wound(started, enemy.ref, 100), 20);
    assert.equal(source.ref.get(lost).skill.sp.value, source.p.skill.sp.cost.default);

    const reserve = target(started, [3, 1]);
    const first = advanceUntil(reserve.state, released, 20);
    assert.equal(enemy.ref.get(first), undefined);
    const after = advanceTo(first, first.tick + 5);
    assert.equal(hp(after, reserve.ref), 10000);
    assert.equal(source.ref.get(after).skill.sp.value, 0);
});

test("Pallas S1 outputs twice on the original target and heals each time even on dodge", () => {
    const source = setup(0);
    const enemy = target(wound(source.state, source.ref, 200), [2, 1]);
    const evading = install(enemy.state, enemy.ref, dodge(1, ["PHYSICAL"]), initial).state;
    const charged = modify(evading, source.ref, source.p.skill.sp.cost.default, false).state;
    const first = advanceUntil(charged, released, 20);
    const second = advanceUntil(first, s => s.events.some(e => e.type === "HEAL"), 5);
    assert.equal(second.tick - first.tick, 3);
    assert.equal(released(second), false);
    assert.equal(hp(second, source.ref) - hp(charged, source.ref), 90);
    assert.equal(hp(second, enemy.ref), 10000);
});

test("Pallas S2 reaches the third tile and stuns through dodge but not a failed attack roll", () => {
    const source = setup(1);
    const enemy = target(source.state, [4, 1]);
    const evading = install(enemy.state, enemy.ref, dodge(1, ["PHYSICAL"]), initial).state;
    const active = chargeAndActivate(evading, source.ref, source.p.skill.sp.cost.default);
    const stunned = state => forHost(state, enemy.ref).some(e => e.definition === stun && e.lifecycle === "ACTIVE");
    const hit = advanceUntil(active.state, released, 20);
    assert.ok(stunned(hit));
    assert.equal(hp(hit, enemy.ref), 10000);
    const inaccurate = update(active.state, source.ref, setHitRateContribution("PHYSICAL", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    assert.equal(stunned(advanceUntil(inaccurate, released, 20)), false);
});

test("S3 transfers to a new lowland ally and back, while X3 and the blessing compete above separate strict thresholds", () => {
    const source = setup(2, x);
    const active = advanceUntil(chargeAndRequest(source.state, source.ref, source.p.skill.sp.cost.default),
        state => source.ref.get(state).skill.activation !== null, 20);
    near(attack(active, source.ref), source.p.attributes.attack * 2.5);
    assert.equal(capacity(active, source.ref), 3);

    const front = minos(active, [2, 1]);
    let state = advanceTo(front.state, front.state.tick + 1);
    near(attack(state, source.ref), source.p.attributes.attack * 2.3);
    assert.equal(capacity(state, source.ref), 2);
    near(attack(state, front.ref), 15);
    state = advanceTo(wound(state, front.ref, 200), state.tick + 4);
    near(attack(state, front.ref), 13);
    state = advanceTo(wound(state, front.ref, 300), state.tick + 4);
    near(attack(state, front.ref), 10);
    near(resolveDefense(state, front.ref.get(state)), 135);
    assert.equal(capacity(state, front.ref), 1);

    state = remove(state, front.ref, { reason: "RETREAT" });
    near(attack(state, source.ref), source.p.attributes.attack * 2.5);
    assert.equal(capacity(state, source.ref), 3);
    state = finish(state, source.ref.get(state).skill.activation.ref);
    near(attack(state, source.ref), source.p.attributes.attack * 1.3);
    assert.equal(capacity(state, source.ref), 2);
});

test("S3 keeps the blessing on Pallas across high ground while Y3 heals both local and marked allies per target", () => {
    const source = setup(2, y);
    const tile = [2, 1];
    const high = updateTile(source.state, tile, { ...getTile(source.state.battlefield.map, tile).state, elevation: "HIGHLAND" });
    const front = minos(high, tile);
    const far = minos(front.state, [6, 1]);
    let state = far.state;
    for (const ally of [front.ref, far.ref, source.ref]) state = wound(state, ally, 500);
    state = chargeAndRequest(state, source.ref, source.p.skill.sp.cost.default);
    for (let i = 0; i < 4; i++) state = target(state, [2 + 0.25 * i, 1]).state;
    const hit = advanceUntil(state, released, 40);
    assert.equal(capacity(hit, source.ref), 3);
    assert.equal(hit.events.filter(e => e.type === "DAMAGE").length, 3);
    assert.equal(hp(hit, source.ref) - hp(state, source.ref), 315);
    assert.equal(hp(hit, front.ref) - hp(state, front.ref), 315);
    assert.equal(hp(hit, far.ref) - hp(state, far.ref), 120);
});

test("Local healing skips a heal-free owner but includes a non-operator in front", () => {
    const source = setup(0);
    const ally = target(source.state, [2, 1], {
        side: { value: "ALLY" }, profession: { base: "TOKEN", sub: null, extra: [] },
    });
    const enemy = target(ally.state, [3, 1]);
    let state = install(enemy.state, source.ref, healFree, initial).state;
    state = wound(wound(state, ally.ref, 100), source.ref, 100);
    const hit = advanceUntil(state, released, 20);
    assert.equal(hp(hit, source.ref), hp(state, source.ref));
    assert.equal(hp(hit, ally.ref) - hp(state, ally.ref), 45);
});
