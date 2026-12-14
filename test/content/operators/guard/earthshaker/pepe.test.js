// Contract: [Pepe](../../../../../docs/content/operators/guard/earthshaker/pepe.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { vitality } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../../dist/core/effect/index.js";
import { bind, blockSkillActivation, isBound, isStunned, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { released as releaseHook, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolveAttack, setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { hp, pepe, released, x } from "./scenario.js";

const resistable = { ...effectInitial, resistable: true };

test("RA-alpha applies its stats without changing redeployment or activating HMR-X", () => {
    const base = pepe().parameters.attributes;
    const host = pepe({ module: { id: "uniequip_003_pepe", level: 3 } });
    const stats = host.parameters.attributes;
    assert.equal(stats.maxHp, base.maxHp + 350);
    assert.equal(stats.defense, base.defense + 135);
    assert.equal(stats.redeployTime, base.redeployTime);
    const main = target(host.state, [3, 1]);
    const side = target(main.state, [4, 1]);
    const third = target(side.state, [3, 0]);
    const state = advanceUntil(third.state, released, 28);
    const power = (base.attack + 85) * 1.16;
    near(10000 - hp(state, main.ref), power);
    near(10000 - hp(state, side.ref), power * 0.5);
});

test("Lotus follows the deployed Guard profession and ends with Pepe", () => {
    const host = pepe({ potential: 3 });
    const ally = { side: { value: "ALLY" } };
    const guard = target(host.state, [4, 1], { ...ally, profession: { base: "GUARD", sub: "LORD", extra: [] } });
    const token = target(guard.state, [4, 2], { ...ally, profession: { base: "TOKEN", sub: "LORD", extra: [] } });
    near(resolveAttack(token.state, guard.ref.get(token.state)), 12);
    near(resolveAttack(token.state, token.ref.get(token.state)), 10);
    const state = remove(token.state, host.ref, { reason: "RETREAT" });
    near(resolveAttack(state, guard.ref.get(state)), 10);
});

test("S1 needs an available attack and skill before purging the full resistable set", () => {
    const host = pepe();
    let state = skills.modify(host.state, host.ref, 10, false).state;
    state = install(state, host.ref, stun, resistable).state;
    state = install(state, host.ref, bind, resistable).state;
    state = advanceTo(state, 2);
    assert.ok(isStunned(state, host.ref));
    const main = target(state, [3, 1]);
    for (const blocker of [stun, blockSkillActivation]) {
        const denied = advanceTo(install(main.state, host.ref, blocker, effectInitial).state, 3);
        assert.ok(isBound(denied, host.ref));
        assert.equal(host.ref.get(denied).skill.sp.value, 10);
    }
    state = advanceTo(main.state, 3);
    assert.ok(!isStunned(state, host.ref) && !isBound(state, host.ref));
    assert.equal(host.ref.get(state).skill.sp.value, 5);
    state = install(state, host.ref, stun, resistable).state;
    state = advanceTo(state, 5);
    assert.ok(isStunned(state, host.ref));
    assert.equal(host.ref.get(state).skill.sp.value, 5);
});

test("S1 refunds a paid attack on primary death without redirecting it to a survivor", () => {
    const host = pepe();
    const primary = target(host.state, [3, 1]);
    const secondary = target(primary.state, [3.2, 1]);
    let state = advanceTo(skills.modify(secondary.state, host.ref, 5, false).state, 2);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    const kill = state => damage(state, { source: null, attackHit: null, target: primary.ref, parameters: parameters(10000, "TRUE") }).state;
    const atRelease = update(state, host.ref, setHook(releaseHook, {
        id: "test/death-on-release", priority: 0, invoke: state => ({ state: kill(state), value: undefined }),
    }));
    const spent = advanceTo(atRelease, 55);
    assert.equal(host.ref.get(spent).skill.sp.value, 0);
    assert.equal(hp(spent, secondary.ref), 10000);
    state = kill(state);
    assert.equal(host.ref.get(state).skill.sp.value, 5);
    assert.equal(host.ref.get(state).skill.activation, null);
    const next = advanceTo(state, 3);
    assert.equal(host.ref.get(next).skill.sp.value, 0);
    assert.equal(hp(advanceTo(next, 26), secondary.ref), 10000);
});

test("X3 legacy pays only Pepe's kills after the replacement round", () => {
    const host = pepe({ module: x });
    const main = target(host.state, [3, 1], { vitality: vitality(100) });
    const side = target(main.state, [4, 1], { vitality: vitality(100) });
    const other = target(side.state, [6, 1]);
    let state = advanceUntil(skills.modify(other.state, host.ref, 5, false).state, released, 28);
    assert.equal(side.ref.get(state), undefined);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    state = damage(state, { source: null, attackHit: null, target: other.ref, parameters: parameters(10000, "TRUE") }).state;
    state = advanceUntil(state, s => host.ref.get(s).skill.activation === null, 32);
    assert.equal(host.ref.get(state).skill.sp.value, 4);
});

test("An interrupted S2 opening leaves the first speed bonus and payment intact", () => {
    const host = pepe({ skillIndex: 1 });
    let state = chargeAndRequest(host.state, host.ref, 25);
    state = install(state, host.ref, stun, { ...resistable, expiration: duration(3) }).state;
    state = advanceTo(state, 12);
    assert.equal(host.ref.get(state).skill.sp.value, 25);
    for (const bonus of [80, 120, 160, 160]) {
        state = chargeAndRequest(state, host.ref, 25);
        state = advanceUntil(state, s => host.ref.get(s).skill.activation, 12);
        assert.equal(resolveSpeed(host.ref.get(state)), host.parameters.attributes.attackSpeed + bonus);
        state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    }
});

test("S2 randomly mixes extended range and an out-of-range blocker without forcing either", () => {
    const host = pepe({ skillIndex: 1 }, { rngState: 7 });
    const far = target(host.state, [4, 2]);
    const held = target(far.state, [2.2, 1], { blockable: { volume: 1, restrictions: [] } });
    let state = chargeAndRequest(acquire(held.state, host.ref, held.ref), host.ref, 25);
    state = update(advanceTo(state, 9), held.ref, setPosition([0, 1]));
    state = advanceUntil(state, released, 8);
    assert.ok(hp(state, far.ref) < 10000);
    assert.equal(hp(state, held.ref), 10000);
    state = advanceTo(state, 78);
    assert.ok(hp(state, held.ref) < 10000);
});

test("S3 adds an out-of-circle blocker and grows once per swing, then clears the stacks", () => {
    const host = pepe({ skillIndex: 2 });
    const blockable = { volume: 1, restrictions: [] };
    const first = target(host.state, [2.2, 1], { blockable, vitality: vitality(50000) });
    const second = target(first.state, [1.8, 1], { blockable, vitality: vitality(50000) });
    let state = acquire(acquire(second.state, host.ref, first.ref), host.ref, second.ref);
    state = chargeAndRequest(state, host.ref, 45);
    const blind = update(state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "test/blind", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const missed = advanceUntil(blind, released, 50);
    assert.ok(isStunned(missed, first.ref));
    assert.ok(!isStunned(missed, second.ref));
    state = advanceTo(state, 20);
    state = update(state, second.ref, setPosition([0, 1]));
    state = update(state, host.ref, setHook(sourceFormula, {
        id: "test/stun-before-damage", priority: 0,
        invoke(state, { request }, value) {
            assert.ok(isStunned(state, request.target));
            return { state, value };
        },
    }));
    const origin = first.ref.get(state).position;
    const edge = target(state, [origin[0] + 1.2, origin[1]]);
    state = advanceUntil(edge.state, released, 28);
    const attack = host.parameters.attributes.attack;
    near(50000 - hp(state, second.ref), attack * 3.56 * 0.5);
    assert.equal(hp(state, edge.ref), 10000);
    near(resolveAttack(state, host.ref.get(state)), attack * 3.81);
    state = advanceTo(state, state.tick + 26);
    assert.ok(isStunned(state, first.ref));
    assert.ok(!isStunned(state, second.ref));
    state = advanceUntil(state, released, 39);
    near(10000 - hp(state, edge.ref), attack * 3.81 * 0.5);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(resolveAttack(state, host.ref.get(state)), attack * 1.16);
});
