// Contract: [Taraxacum](../../../../../docs/content/operators/medic/watchman/taraxacum.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as layer from "../../../../../dist/core/unit/capability/layer/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { advanceTo, advanceUntil, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { ally, hit, hp, medic } from "./scenario.js";

function capacity(state, ref) {
    const self = ref.get(state);
    return blocker.resolveCapacity(self.definition.blocker, self.blocker);
}

test("T1 adds a single shelter and capacity to current FLY recipients, not AIR layer", () => {
    const host = medic();
    const other = medic(host.state, 0, [1, 2]);
    const definition = host.ref.get(other.state).definition;
    const friend = ally(other.state, [3, 2], definition);
    const airLayer = ally(friend.state, [2, 1], definition, blocker.ground, "AIR");
    let state = advanceTo(airLayer.state, 1);
    const base = definition.blocker.capacity;
    assert.equal(capacity(state, friend.ref), base);
    assert.equal(capacity(state, airLayer.ref), base);

    state = update(state, friend.ref, blocker.setRule(blocker.air));
    state = advanceTo(state, state.tick + 1);
    assert.equal(capacity(state, friend.ref), base + 1);
    assert.equal(capacity(state, airLayer.ref), base);
    state = hit(state, friend.ref, 1000, "PHYSICAL");
    near(hp(state, friend.ref), 10000 - 1000 * (1 - host.parameters.talent.shelter));
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(capacity(state, friend.ref), base + 1);
    state = update(state, friend.ref, blocker.setRule(blocker.ground));
    state = advanceTo(state, state.tick + 1);
    assert.equal(capacity(state, friend.ref), base);
    const before = hp(state, friend.ref);
    state = hit(state, friend.ref, 1000, "PHYSICAL");
    near(hp(state, friend.ref), before - 1000);
    state = update(state, friend.ref, blocker.setRule(blocker.air));
    state = advanceTo(state, state.tick + 1);
    assert.equal(capacity(state, friend.ref), base + 1);
    state = remove(state, other.ref, { reason: "RETREAT" });
    assert.equal(capacity(state, friend.ref), base);
});

test("S1 pays time through takeoff, uses direct random healing and keeps FLY until landing completes", () => {
    const host = medic();
    const first = ally(host.state, [3, 2], host.ref.get(host.state).definition);
    const second = ally(first.state, [4, 2], host.ref.get(first.state).definition);
    let state = chargeAndRequest(second.state, host.ref, 100);
    const initialSeed = state.execution.rngState;
    const skill = host.parameters.skill;
    const live = () => host.ref.get(state);
    const activatedAt = state.tick;
    state = advanceTo(state, activatedAt + 1);
    assert.deepEqual(live().blocker.rule.layers, ["AIR"]);
    assert.equal(layer.resolveType(live()), "GROUND");
    near(resolveBaseInterval(live()), host.parameters.attributes.baseAttackTime * 30 * skill.intervalScale);
    const injuredDuringTakeoff = advanceTo(hit(state, first.ref, 2000), activatedAt + 29);
    assert.equal(hp(injuredDuringTakeoff, first.ref), 8000);
    assert.equal(injuredDuringTakeoff.execution.rngState, initialSeed);
    state = advanceTo(state, activatedAt + 35);
    assert.equal(state.execution.rngState, initialSeed);
    assert.equal(capacity(state, host.ref), live().definition.blocker.capacity + 1);

    state = hit(hit(state, first.ref, 2000), second.ref, 7000);
    state = advanceUntil(state, current => current.events.some(e => e.type === "HEAL"), 2);
    // Seed 7 chooses the first wounded recipient even though the second has much lower HP.
    near(hp(state, first.ref), 8000 + resolveAttack(state, live()) * skill.healingScale);
    assert.equal(hp(state, second.ref), 3000);
    assert.notEqual(state.execution.rngState, initialSeed);
    assert.equal([...projectiles.all(state)].length, 0);
    state = advanceTo(state, activatedAt + skill.durationTicks + 1);
    assert.equal(live().skill.activation, null);
    assert.deepEqual(live().blocker.rule.layers, ["AIR"]);
    state = advanceTo(state, state.tick + 29);
    assert.deepEqual(live().blocker.rule.layers, ["AIR"]);
    state = advanceTo(state, state.tick + 1);
    assert.deepEqual(live().blocker.rule.layers, ["GROUND"]);
});

test("S2 requires a FLY primary for the second shot; each primary independently splashes around its victim while eligible source remains", () => {
    const host = medic(undefined, 1);
    const definition = host.ref.get(host.state).definition;
    const first = ally(host.state, [4, 1], definition, blocker.air);
    const second = ally(first.state, [4, 3], definition);
    const common = ally(second.state, [5, 2], definition);
    const upper = ally(common.state, [5, 1], definition);
    const lower = ally(upper.state, [5, 3], definition);
    let state = lower.state;
    for (const [recipient, injury] of [[first.ref, 2000], [second.ref, 6000], [common.ref, 7000], [upper.ref, 6000], [lower.ref, 6000]]) {
        state = hit(state, recipient, injury);
    }

    const primaries = current => projectiles.all(current).filter(p => p.definition.id === "projectile_chr_taraxa_s2_1").toArray();
    const splashes = current => projectiles.all(current).filter(p => p.definition.id === "projectile_chr_taraxa_s2_2").toArray();
    const charged = chargeAndRequest(state, host.ref, 100);
    const notFlying = update(charged, first.ref, blocker.setRule(blocker.ground));
    const single = advanceUntil(notFlying, current => primaries(current).length > 0, 100);
    assert.deepEqual(primaries(single).map(p => p.state.target), [second.ref]);

    const emitted = advanceUntil(charged, current => primaries(current).length > 0, 100);
    assert.deepEqual(primaries(emitted).map(p => p.state.target), [first.ref, second.ref]);
    const shotAttack = resolveAttack(emitted, host.ref.get(emitted));
    const absent = remove(emitted, host.ref, { reason: "RETREAT" });
    const noSource = advanceTo(absent, absent.tick + 30);
    near(hp(noSource, first.ref), 8000 + shotAttack);
    near(hp(noSource, second.ref), 4000 + shotAttack);
    assert.equal(hp(noSource, common.ref), 3000);
    assert.equal(splashes(noSource).length, 0);

    state = skills.finish(emitted, skills.ref(host.ref.get(emitted).skill.activation));
    state = advanceUntil(state, current => splashes(current).length === 4, 20);
    const children = splashes(state);
    assert.deepEqual(children.filter(p => p.state.target === common.ref).map(p => p.position), [[4, 1], [4, 3]]);
    assert.ok(children.every(p => p.state.source === host.ref));
    assert.ok(children.some(p => p.state.target === upper.ref));
    assert.ok(children.some(p => p.state.target === lower.ref));
    const attack = resolveAttack(state, host.ref.get(state));
    state = advanceTo(state, state.tick + 15);
    near(hp(state, common.ref), 3000 + 2 * attack * host.parameters.skill.splashScale);
    near(hp(state, upper.ref), 4000 + attack * host.parameters.skill.splashScale);
    near(hp(state, lower.ref), 4000 + attack * host.parameters.skill.splashScale);
    assert.equal(splashes(state).length, 0);
});
