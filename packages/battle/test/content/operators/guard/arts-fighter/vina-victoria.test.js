// Contract: [Vina Victoria](../../../../../../../docs/content/operators/guard/arts-fighter/vina-victoria.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/guard/arts-fighter/vina-victoria/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/vina-victoria/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isTrembling, trembleImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { barrier } from "../../../../../dist/core/effects/protection/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { all, ref, remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { spawn } from "../../../../helpers/unit.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const y = { id: "uniequip_003_siege2", level: 1 };
const hits = state => state.events.filter(event => event.type === "DAMAGE");
const vows = state => all(state).filter(unit => unit.definition.id === tokenId).map(ref).toArray();
const blockable = { volume: 1, restrictions: [] };

test("S1 strikes the ground cross independently of its single Arts target", () => {
    const config = resolve({ ...profile, skillIndex: 0 }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const main = target(host.state, [2, 1]);
    const behind = target(main.state, [0, 1]);
    const air = target(behind.state, [1, 2], { layer: { type: "AIR" } });
    const charged = skills.modify(air.state, host.ref, config.skill.sp.cost.default, false).state;
    const state = advanceUntil(charged, state => hits(state).length > 0, 30);
    assert.deepEqual(hits(state).map(event => [event.target, event.damageType]), [
        [main.ref, "TRUE"], [behind.ref, "TRUE"], [main.ref, "ARTS"],
    ]);
    near(hits(state)[1].amount, config.attributes.attack * config.skill.scale);
});

test("Only other eligible allies receive protection and count towards ATK and the S2 recovery threshold", () => {
    const config = resolve({ ...profile, skillIndex: 1, module: { id: "uniequip_002_siege2", level: 3 } }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const ally = base => ({ side: { value: "ALLY" }, profession: { base, sub: null, extra: [] } });
    const trap = target(host.state, [0, 1], ally("TRAP"));
    const first = target(trap.state, [1, 2], ally("TOKEN"));
    let state = advanceTo(first.state, 1);
    const attack = config.attributes.attack;
    near(resolveAttack(state, host.ref.get(state)), attack * 1.07);
    near(skills.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    const second = target(state, [2, 2], ally("TOKEN"));
    state = advanceTo(second.state, 2);
    near(skills.resolveRecoverySpeed(state, host.ref.get(state)), 1.5);
    const hit = damage(state, { source: null, target: first.ref, attackHit: null, parameters: parameters(100) });
    near(hit.value.application.hpLoss, 74);
    state = remove(hit.state, second.ref, { reason: "SCRIPT" });
    near(skills.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = remove(state, host.ref, { reason: "RETREAT" });
    near(damage(state, { source: null, target: first.ref, attackHit: null, parameters: parameters(100) }).value.application.hpLoss, 100);
});

test("S2 auto activation keeps its extended two-target attack indefinitely", () => {
    const config = resolve({ ...profile, skillIndex: 1 }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    let state = skills.modify(host.state, host.ref, config.skill.sp.cost.default, false).state;
    state = advanceUntil(state, current => host.ref.get(current).skill.activation !== null, 30);
    const close = target(state, [2, 1]);
    const far = target(close.state, [3, 1]);
    state = advanceUntil(far.state, current => hits(current).length > 0, 30);
    assert.deepEqual(hits(state).map(event => event.target), [close.ref, far.ref]);
    assert.equal(host.ref.get(state).skill.activation.duration.type, "INFINITE");
});

test("Tremble immunity preserves first-hit eligibility, and the mark ends with the deployment", () => {
    const definition = create(resolve({ ...profile, skillIndex: 0, module: y }, tables));
    let host = placeOperator(battle(), definition, [1, 1]);
    const enemy = target(host.state, [5, 1], { rank: { value: "ELITE" } });
    const strike = state => damage(state, { source: host.ref, target: enemy.ref, attackHit: null, parameters: parameters(100, "TRUE") }).state;
    const immunity = effects.install(enemy.state, enemy.ref, trembleImmunity, effectInitial);
    let state = strike(immunity.state);
    assert.equal(isTrembling(state, enemy.ref), false);
    state = strike(effects.remove(state, immunity.value));
    state = advanceTo(state, 119);
    assert.equal(isTrembling(state, enemy.ref), true);
    state = strike(advanceTo(state, 121));
    assert.equal(isTrembling(state, enemy.ref), false);
    host = placeOperator(remove(state, host.ref, { reason: "RETREAT" }), definition, [1, 1]);
    assert.equal(isTrembling(strike(host.state), enemy.ref), true);
});

test("Y3 preserves the first hit through full absorption and amplifies only the remainder", () => {
    const config = resolve({ ...profile, skillIndex: 0, module: { ...y, level: 3 } }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const enemy = target(host.state, [5, 1]);
    const shield = effects.install(enemy.state, enemy.ref, barrier(140), effectInitial);
    const strike = state => damage(state, {
        source: host.ref, target: enemy.ref, attackHit: null, parameters: parameters(100, "TRUE"),
    });
    const blocked = strike(shield.state);
    assert.equal(blocked.value.type, "CANCELLED");
    assert.equal(isTrembling(blocked.state, enemy.ref), false);
    const first = strike(blocked.state);
    assert.equal(isTrembling(first.state, enemy.ref), true);
    near(first.value.application.hpLoss, 69);
});

test("Y3 potential 3 extends only normal tremble and the bonus ends with tremble", () => {
    const config = resolve({ ...profile, skillIndex: 0, potential: 3, module: { ...y, level: 3 } }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const normal = target(host.state, [5, 1]);
    const boss = target(normal.state, [6, 1], { rank: { value: "BOSS" } });
    const strike = (state, enemy) => damage(state, {
        source: host.ref, target: enemy, attackHit: null, parameters: parameters(100, "TRUE"),
    });
    const first = strike(boss.state, normal.ref);
    const second = strike(first.state, boss.ref);
    let state = advanceTo(second.state, 209);
    assert.equal(isTrembling(state, normal.ref), true);
    const expired = strike(advanceTo(state, 211), normal.ref);
    near(expired.value.application.hpLoss, 100);
    state = advanceTo(expired.state, 359);
    assert.equal(isTrembling(state, boss.ref), true);
    assert.equal(isTrembling(advanceTo(state, 361), boss.ref), false);
});

test("S3 merges ground and live ally blocks at release under one limit, including air", () => {
    const config = resolve({ ...profile, skillIndex: 2, skillLevel: 1 }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const ally = target(host.state, [0, 1], {
        side: { value: "ALLY" }, occupancy: { slot: "OCCUPANT" },
        blocker: { rule: blocker.air, capacity: 1, restrictions: [], calculateOffset: blocking.calculateOffset },
    }, { occupancy: { tile: [0, 1], direction: "LEFT" } });
    let state = chargeAndRequest(ally.state, host.ref, config.skill.sp.cost.default);
    state = advanceUntil(state, current => vows(current).length > 0, 20);
    const both = target(state, [1.2, 1], { blockable });
    const air = target(both.state, [0, 1], { blockable, layer: { type: "AIR" } });
    const extra = target(air.state, [2, 1]);
    state = blocking.acquire(extra.state, host.ref, both.ref);
    state = advanceTo(state, state.tick + 3);
    state = blocking.acquire(state, ally.ref, air.ref);
    state = advanceUntil(state, current => hits(current).length > 0, 15);
    assert.deepEqual(hits(state).map(event => [event.target, event.damageType]), [[both.ref, "TRUE"], [air.ref, "TRUE"]]);
});

test("S3 retains its living primary target when reselection finds nobody", () => {
    const config = resolve({ ...profile, skillIndex: 2 }, tables);
    const host = placeOperator(battle(), create(config), [1, 1]);
    const charged = chargeAndRequest(host.state, host.ref, config.skill.sp.cost.default);
    const active = advanceUntil(charged, state => vows(state).length > 0, 20);
    const enemy = target(active, [2, 1]);
    const started = advanceUntil(enemy.state, state => state.events.some(
        event => isContentEvent(event, attackStarted) && event.payload.execution.host === host.ref,
    ), 4);
    const moved = update(started, enemy.ref, setPosition([5, 1]));
    const released = advanceUntil(moved, state => hits(state).length > 0, 15);
    assert.equal(hits(released)[0].target, enemy.ref);
    near(hits(released)[0].amount, resolveAttack(released, host.ref.get(released)));
});

test("Golden Vows spawn once on empty tiles, inherit direction and leave with skill or owner", () => {
    const config = resolve({ ...profile, skillIndex: 2, module: { ...y, level: 2 } }, tables);
    const host = spawn(battle([], { rows: 1 }), create(config), [1, 0], {
        occupancy: { tile: [1, 0], direction: "LEFT" }, facing: { direction: "LEFT" },
    });
    let state = chargeAndRequest(host.state, host.ref, config.skill.sp.cost.default);
    state = advanceUntil(state, current => vows(current).length > 0, 20);
    const [right, left] = vows(state).sort((a, b) => b.get(state).position[0] - a.get(state).position[0]);
    assert.equal(vows(state).length, 2);
    assert.equal(right.get(state).occupancy.direction, "LEFT");
    const enemy = target(state, right.get(state).position);
    const first = advanceUntil(enemy.state, current => hits(current).length > 0, 25);
    assert.equal(isTrembling(first, enemy.ref), false);
    near(hits(first)[0].amount, 500);
    const strike = (state, source) => damage(state, {
        source, target: enemy.ref, attackHit: null, parameters: parameters(100, "TRUE"),
    });
    const ownerHit = strike(first, host.ref);
    const vowHit = strike(ownerHit.state, right);
    near(vowHit.value.application.hpLoss, 110);
    state = damage(vowHit.state, { source: enemy.ref, target: left, attackHit: null, parameters: parameters(5000, "TRUE") }).state;
    state = advanceTo(state, state.tick + 1);
    assert.deepEqual(vows(state), [right]);
    assert.deepEqual(vows(remove(state, host.ref, { reason: "RETREAT" })), []);
    assert.deepEqual(vows(skills.finish(state, ref(host.ref.get(state).skill.activation))), []);
});
