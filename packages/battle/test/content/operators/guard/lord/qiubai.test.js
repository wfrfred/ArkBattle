// Contract: [Qiubai](../../../../../../../docs/content/operators/guard/lord/qiubai.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceUntil, advanceTo, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { create } from "../../../../../dist/content/operators/guard/lord/qiubai/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/qiubai/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import * as control from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectile from "../../../../../dist/core/projectile/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const base = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_qiubai", level: 3 };
const moduleY = { id: "uniequip_003_qiubai", level: 3 };
const ongoing = { source: null, scopes: [], expiration: { type: "INFINITE" }, enabled: true, durable: false, resistable: false };

function setup(skillIndex, overrides = {}) {
    const data = resolve({ ...base, skillIndex, ...overrides }, tables);
    const definition = create(data);
    return { ...placeOperator(battle([], { rngState: 1 }), definition, [2, 1]), definition, attack: data.attributes.attack };
}

function blocked(state, position) {
    return target(state, position, {
        vitality: vitality(50000),
        blockable: { volume: 1, restrictions: [] },
        locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }, { locomotion: { mode: "WALK" } });
}

const hits = state => state.events.filter(event => event.type === "DAMAGE");

test("Leave a Feather refunds a lost windup, fires even in Combat and explodes at departure independently of bind", () => {
    const host = setup(0, { elite: 1, level: 80, skillLevel: 7 });
    const first = blocked(host.state, [2.5, 1]);
    let state = step(skills.modify(block(first.state), host.ref, 5, false).state, []);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    state = remove(state, first.ref, { reason: "EXIT" });
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 25);
    assert.equal(host.ref.get(state).skill.sp.value, 5);

    const victim = blocked(state, [2.5, 1]);
    state = advanceUntil(block(victim.state), current => projectile.all(current).some(p => p.definition.id === "projectile_chr_qiubai_s1"), 30);
    state = advanceUntil(state, current => control.isBound(current, victim.ref), 10);
    near(hits(state)[0].amount, host.attack);
    const air = target(state, [3.5, 1], { layer: { type: "AIR" } });
    const ground = target(air.state, [2, 2]);
    state = effects.install(ground.state, victim.ref, control.bindAnti, ongoing).state;
    assert.equal(control.isBound(state, victim.ref), false);
    assert.equal(air.ref.get(state).vitality.health.hp, 10000);
    const due = advanceTo(state, state.tick + 74);
    assert.equal(air.ref.get(due).vitality.health.hp, 10000);
    const blast = step(due, []);
    assert.deepEqual(hits(blast).map(e => e.targetUnitId), [victim.ref.id, air.ref.id, ground.ref.id]);
    const immune = effects.install(state, victim.ref, control.bindImmunity, ongoing).state;
    for (const branch of [immune, remove(state, host.ref, { reason: "RETREAT" })]) {
        const gone = remove(branch, victim.ref, { reason: "EXIT" });
        assert.equal(air.ref.get(gone).vitality.health.hp, 10000);
    }
    state = remove(state, victim.ref, { reason: "EXIT" });
    for (const other of [air, ground]) near(other.ref.get(state).vitality.health.hp, 10000 - host.attack * 2.4);
});

test("Shadow sword locks the opening ground list, attacks air during the mode and reselects before ATK drops", () => {
    const host = setup(1);
    const behind = blocked(host.state, [1.45, 1]);
    const front = target(behind.state, [6, 1]);
    const air = target(front.state, [4, 1], { layer: { type: "AIR" }, vitality: vitality(50000) });
    let state = chargeAndRequest(block(air.state), host.ref, 10);
    const late = target(state, [5, 1], { vitality: vitality(50000) });
    state = advanceUntil(late.state, current => hits(current).length > 0, 20);
    assert.deepEqual(hits(state).map(e => e.targetUnitId), [behind.ref.id, front.ref.id]);
    near(hits(state)[0].amount, host.attack * 3);
    assert.ok(control.isSluggish(state, front.ref));
    assert.equal(control.isSluggish(state, late.ref), false);
    state = remove(remove(state, behind.ref, { reason: "EXIT" }), front.ref, { reason: "EXIT" });
    state = advanceUntil(state, current => host.ref.get(current).skill.activation !== null, 25);
    assert.ok(control.isSluggish(state, late.ref));
    assert.equal(control.isSluggish(state, air.ref), false);
    state = advanceUntil(state, current => hits(current).some(e => e.targetUnitId === air.ref.id), 50);
    near(hits(state).find(e => e.targetUnitId === air.ref.id).amount, host.attack * 2.4 * 0.8);
    state = advanceUntil(state, current => resolveAttack(current, host.ref.get(current)) === host.attack, 150);
    assert.deepEqual(hits(state).map(e => [e.targetUnitId, e.damageType]), [[late.ref.id, "PHYSICAL"]]);
    near(hits(state)[0].amount, host.attack * 2.4 * 3);
    assert.ok(control.isSluggish(state, late.ref));
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 6);
    assert.equal(control.isSluggish(state, late.ref), false);
});

test("Snow fires three Arts projectiles including the blocker and gains one stack per finished round", () => {
    const host = setup(2);
    const a = target(host.state, [4, 2], { layer: { type: "AIR" } });
    const b = target(a.state, [4, 1]);
    const extra = target(b.state, [3, 1]);
    const last = blocked(extra.state, [2.5, 1]);
    let state = chargeAndRequest(block(last.state), host.ref, 55);
    state = advanceUntil(state, current => projectile.all(current).some(() => true), 22);
    assert.equal([...projectile.all(state)].length, 3);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
    state = advanceUntil(state, current => hits(current).some(e => e.targetUnitId === last.ref.id), 8);
    assert.equal(hits(state)[0].damageType, "ARTS");
    near(hits(state)[0].amount, host.attack * 1.55);
    state = advanceUntil(state, current => resolveSpeed(host.ref.get(current)) > 100, 30);
    assert.ok(state.events.some(event => event.type === "ACTION_FINISHED" && event.sourceUnitId === host.ref.id));
    assert.equal(resolveSpeed(host.ref.get(state)), 113);
    assert.ok(a.ref.get(state).vitality.health.hp < 10000);
    assert.ok(b.ref.get(state).vitality.health.hp < 10000);
    assert.equal(extra.ref.get(state).vitality.health.hp, 10000);
    state = skills.finish(state, skills.ref(host.ref.get(state).skill.activation));
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

test("A missed X hit can still proc a single delayed double-control hit with current ATK", () => {
    const host = setup(2, { module: moduleX, potential: 5 });
    const victim = target(host.state, [7, 1]);
    const active = chargeAndRequest(victim.state, host.ref, 55);
    let state = damage(active, { source: host.ref, target: victim.ref, attackHit: "HIT_FAILED", parameters: parameters(100) }).state;
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    assert.equal(control.isBound(state, victim.ref), false);
    state = effects.install(state, victim.ref, control.sluggish, ongoing).state;
    const bound = effects.install(state, victim.ref, control.bind, ongoing);
    const cleared = advanceTo(effects.clear(bound.state, victim.ref, e => e.definition !== control.bind && e.definition !== control.sluggish), 4);
    assert.equal(victim.ref.get(cleared).vitality.health.hp, 10000);
    state = update(bound.state, host.ref, setAttackContribution({ id: "scenario/boost", group: null, value: [modifier({ addition: 100 })] }));
    state = advanceTo(state, 3);
    assert.equal(hits(state).length, 0);
    state = step(state, []);
    assert.equal(hits(state).length, 1);
    near(hits(state)[0].amount, resolveAttack(state, host.ref.get(state)) * 0.48 * 2 * 1.2);
});

test("Y consumes a first bind even under immunity, survives a clear and resets per deployment and target", () => {
    const host = setup(0, { module: moduleY });
    const a = target(host.state, [7, 1]);
    const b = target(a.state, [7, 2]);
    const hit = (state, source, target) => damage(state, { source, target, attackHit: "HIT", parameters: parameters(10) }).state;
    let state = effects.install(b.state, a.ref, control.bindImmunity, ongoing).state;
    state = hit(state, host.ref, a.ref);
    assert.equal(control.isBound(state, a.ref), false);
    state = hit(effects.clear(state, a.ref), host.ref, a.ref);
    assert.equal(control.isBound(state, a.ref), false);
    state = hit(state, host.ref, b.ref);
    assert.ok(control.isBound(state, b.ref));
    const next = placeOperator(remove(state, host.ref, { reason: "RETREAT" }), host.definition, [2, 1]);
    state = hit(next.state, next.ref, a.ref);
    assert.ok(control.isBound(state, a.ref));
    state = advanceTo(state, 89);
    assert.ok(control.isBound(state, a.ref));
    assert.equal(control.isBound(step(state, []), a.ref), false);
});

test("Contact LOR-Y counts hidden air hitboxes, excludes devices and follows the sword mode", () => {
    const host = setup(1, { potential: 5, module: { ...moduleY, level: 1 } });
    const first = target(host.state, [3, 1]);
    const device = target(first.state, [4, 1], {
        targetable: { category: "DEVICE", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
    });
    const far = target(device.state, [6, 1]);
    let state = step(far.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 105);
    const edge = target(state, [3.55, 2], { layer: { type: "AIR" } });
    state = effects.install(edge.state, edge.ref, invisible, ongoing).state;
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 117);
    state = remove(state, edge.ref, { reason: "EXIT" });
    assert.equal(resolveSpeed(host.ref.get(state)), 105);
    state = chargeAndRequest(state, host.ref, 10);
    state = advanceUntil(state, current => host.ref.get(current).skill.activation !== null, 40);
    assert.equal(resolveSpeed(host.ref.get(state)), 117);
    state = remove(state, far.ref, { reason: "EXIT" });
    assert.equal(resolveSpeed(host.ref.get(state)), 105);
});
