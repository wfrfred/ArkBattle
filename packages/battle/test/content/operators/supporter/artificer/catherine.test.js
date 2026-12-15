// Contract: [Catherine](../../../../../../../docs/content/operators/supporter/artificer/catherine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { placeOperator, advanceTo, advanceUntil, near, chargeAndRequest, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import * as catherineUnit from "../../../../../dist/content/operators/supporter/artificer/catherine/unit.js";
import * as catherineParameters from "../../../../../dist/content/operators/supporter/artificer/catherine/parameters.js";
import { resolve as resolveRoberta } from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import { create as createRoberta } from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import { resolve as resolveEyja } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { create as createEyja } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { barrier, isBarrier, invincible } from "../../../../../dist/core/effects/protection/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveMaxHp, setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { setDirection } from "../../../../../dist/core/unit/capability/occupancy/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";

import { base as config, deploy, setup as setupOperator } from "./scenario.js";
const initialEffect = { source: null, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" } };

function setup(overrides = {}) {
    return setupOperator(catherineParameters, catherineUnit, overrides, [0, 0]);
}

function recipient(state, tile) {
    return placeOperator(state, createRoberta(resolveRoberta(config, tables)), tile);
}

function shield(state, target) {
    const all = effects.forHost(state, target).filter(isBarrier).toArray();
    assert.ok(all.length <= 1);
    return all[0]?.state.amount ?? 0;
}

function maxHp(state, host) {
    const unit = host.get(state);
    return resolveMaxHp(unit.definition.vitality, unit.vitality);
}

function hit(state, target, power, nature = "DAMAGE") {
    return damage(state, { attackHit: null, source: null, target, parameters: parameters(power, "TRUE"), nature }).state;
}

test("The competing contact shield protects a highland operator and reinitializes on takeover and recontact", () => {
    const { state: initial, owner, deviceCard } = setup();
    const at = [3, 1];
    let state = updateTile(initial, at, { ...getTile(initial.battlefield.map, at).state, placement: "RANGED", elevation: "HIGHLAND" });
    const other = placeOperator(state, createEyja(resolveEyja(config, tables)), at);
    const first = deploy(other.state, deviceCard, [2, 1]);
    const cap = maxHp(first.state, owner) * 0.22;
    near(shield(first.state, other.ref), cap);
    state = advanceTo(first.state, first.state.tick + 450);
    const second = deploy(state, deviceCard, [4, 1], "LEFT");
    state = hit(second.state, other.ref, cap / 2);
    near(shield(state, other.ref), cap / 2);
    state = remove(state, first.value, { reason: "RETREAT" });
    near(shield(state, other.ref), cap);
    state = hit(state, other.ref, cap / 2);
    state = update(state, second.value, setDirection("RIGHT"));
    state = advanceTo(state, state.tick + 1);
    near(shield(state, other.ref), 0);
    state = update(state, second.value, setDirection("LEFT"));
    state = advanceTo(state, state.tick + 1);
    near(shield(state, other.ref), cap);
});

test("Normal barrier recovery restarts on a cancelled damage attempt, ignores LOSS and samples the current owner HP", () => {
    const { state: initial, owner, deviceCard } = setup();
    const other = recipient(initial, [3, 0]);
    let state = deploy(other.state, deviceCard, [2, 0]).state;
    const cap = shield(state, other.ref);
    state = hit(state, other.ref, cap);
    near(shield(state, other.ref), 0);
    state = advanceTo(state, state.tick + 120);
    const immune = effects.install(state, other.ref, invincible, initialEffect);
    state = hit(immune.state, other.ref, 10);
    state = effects.remove(state, immune.value);
    const resetAt = state.tick;
    state = update(state, owner, setMaxHpContribution({ id: "test-hp", group: null, value: [modifier({ multiplier: 0.5 })] }));
    state = advanceTo(state, resetAt + 150);
    state = hit(state, other.ref, 10, "LOSS");
    state = advanceTo(state, resetAt + 180);
    near(shield(state, other.ref), 0);
    state = advanceUntil(state, s => shield(s, other.ref) > 0, 2);
    near(shield(state, other.ref), maxHp(state, owner) * 0.06);
});

test("S1 dynamically buffs allies only with a positive Catherine barrier", () => {
    const { state: initial, deviceCard } = setup({ skillIndex: 0 });
    const other = recipient(initial, [3, 0]);
    const baseAttack = resolveAttack(other.state, other.ref.get(other.state));
    const generic = effects.install(other.state, other.ref, barrier(100), initialEffect);
    let state = advanceTo(generic.state, generic.state.tick + 7);
    near(resolveAttack(state, other.ref.get(state)), baseAttack);
    state = effects.remove(state, generic.value);
    state = deploy(state, deviceCard, [2, 0]).state;
    state = advanceTo(state, state.tick + 7);
    near(resolveAttack(state, other.ref.get(state)), baseAttack * 1.15);
    state = hit(state, other.ref, shield(state, other.ref));
    state = advanceTo(state, state.tick + 7);
    near(resolveAttack(state, other.ref.get(state)), baseAttack);
    state = advanceTo(state, state.tick + 180 + 7);
    near(resolveAttack(state, other.ref.get(state)), baseAttack * 1.15);
});

test("S2 refills zero and new shields using skill HP and suppresses ordinary recovery", () => {
    const { p, state: initial, owner, deviceCard } = setup();
    const other = recipient(initial, [3, 0]);
    let state = deploy(other.state, deviceCard, [2, 0]).state;
    const cap = shield(state, other.ref);
    const hp = maxHp(state, owner);
    state = hit(state, other.ref, cap);
    state = advanceTo(state, state.tick + 140);
    state = chargeAndRequest(state, owner, 100);
    const victim = target(state, [1, 0]);
    state = victim.state;
    state = advanceUntil(state, s => owner.get(s).skill.activation?.lifecycle === "ACTIVE", 20);
    near(maxHp(state, owner), hp * 1.7);
    const activeAt = state.tick;
    state = advanceUntil(state, s => shield(s, other.ref) > 0, 35);
    near(shield(state, other.ref), hp * 1.7 * 0.06);
    state = advanceTo(state, activeAt + 40);
    near(shield(state, other.ref), hp * 1.7 * 0.06);
    state = advanceTo(state, 450);
    const late = recipient(state, [3, 1]);
    state = deploy(late.state, deviceCard, [2, 1]).state;
    const boostedCap = hp * 1.7 * 0.22;
    near(shield(state, late.ref), boostedCap);
    state = hit(state, late.ref, boostedCap);
    state = advanceUntil(state, s => shield(s, late.ref) > 0, 35);
    near(shield(state, late.ref), hp * 1.7 * 0.06);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = advanceTo(state, activeAt + p.skill.durationTicks + 1);
    near(maxHp(state, owner), hp);
    near(shield(state, late.ref), boostedCap);
    state = advanceUntil(state, s => shield(s, late.ref) < boostedCap - 1e-7, 31);
    near(shield(state, late.ref), cap);
    advanceUntil(state, s => victim.ref.get(s).vitality.health.hp < 10000, 60);
});
