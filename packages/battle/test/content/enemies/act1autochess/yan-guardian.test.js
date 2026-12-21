// Contract: [“炎佑”](../../../../../../docs/content/enemies/act1autochess/yan-guardian.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { mode, yanBond } from "../../../../dist/content/enemies/act1autochess/yan-guardian/unit.js";
import * as ep from "../../../../dist/core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../dist/core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../dist/core/battle/targeting/index.js";
import * as effects from "../../../../dist/core/effect/index.js";
import { enemyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { appear, disappear } from "../../../../dist/core/unit/capability/presence/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const id = "enemy_9012_acloon";
const burnable = { elemental: elemental(enemyBursts) };
const ordinaryBond = { mode: 2, members: [], attackScale: 1, damageTakenScale: 1 };
const hp = (state, host) => host.get(state).vitality.health.hp;

function summon(state, bond) {
    return spawnEnemy(state, id, "FLY", {
        destination: null,
        hooks: bond ? yanBond(bond) : undefined,
    });
}

function hit(state, receiver, type) {
    return damage.deal(state, damage.createRequest({
        source: null, target: receiver, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power: 100 } },
    })).state;
}

test("Yan Guardian still pursues a flyer and holds position after a cleanse", () => {
    const enemy = target(battle(), [5, 1], { layer: { type: "AIR" } });
    const guardian = summon(enemy.state);
    const cleared = effects.clear(guardian.state, guardian.ref);
    const first = advanceUntil(cleared, (s) => hp(s, enemy.ref) < 10000, 140);
    const position = guardian.ref.get(first).position;
    assert.ok(position[0] > 2 && position[0] < 4);
    assert.deepEqual(guardian.ref.get(advanceTo(first, first.tick + 50)).position, position);
    const far = update(first, enemy.ref, setPosition([7, 1]));
    assert.ok(guardian.ref.get(advanceTo(far, far.tick + 60)).position[0] > position[0]);
});

test("default volley tracks three enemies, with burn independent of elemental fragility", () => {
    const ground = target(battle(), [1.5, 1], burnable);
    const air = target(ground.state, [2, 1], { ...burnable, layer: { type: "AIR" } });
    const third = target(air.state, [2, 1]);
    const fourth = target(third.state, [2, 1]);
    const guardian = summon(fourth.state);
    const before = advanceTo(guardian.state, 20);
    assert.equal(hp(before, ground.ref), 10000);
    const after = advanceTo(before, 30);
    assert.deepEqual([ground, air, third, fourth].map((unit) => hp(after, unit.ref)), [9400, 9400, 9400, 10000]);
    for (const unit of [ground, air]) assert.equal(unit.ref.get(after).elemental.ep.BURN, 880);
    assert.equal(hp(hit(after, ground.ref, "ELEMENTAL"), ground.ref), 9280);
    const outside = advanceTo(update(after, ground.ref, setPosition([2.5, 1])), 31);
    assert.equal(hp(hit(outside, ground.ref, "ELEMENTAL"), ground.ref), 9300);
});

test("Yan bond samples members once and applies independent reinforcement and protection", () => {
    const member = target(battle(), [1, 1], { side: { value: "ALLY" } });
    const first = target(member.state, [1.5, 1], burnable);
    const second = target(first.state, [2, 1]);
    const guardian = summon(second.state, {
        mode: 2, members: [member.ref], attackScale: 1.5, damageTakenScale: 0.1,
    });
    const state = hit(guardian.state, guardian.ref, "TRUE");
    assert.equal(hp(state, guardian.ref), 14990);
    assert.equal(targeting.healing(member.ref.get(state))(state)(guardian.ref.get(state)), false);
    const injury = {
        source: first.ref, target: guardian.ref, attackType: "NONE", applyWay: "NONE",
        nature: "DAMAGE", parameters: { type: "NEURAL", power: 500 },
    };
    assert.equal(ep.deal(state, injury).value.type, "CANCELLED");
    const absent = update(state, member.ref, disappear());
    const after = advanceTo(absent, 30);
    assert.equal(hp(after, first.ref), 10000 - (600 + 3) * 1.5);
    assert.equal(hp(after, second.ref), 10000);
    assert.equal(hp(after, guardian.ref), 14990);

    const cleared = effects.clear(update(after, member.ref, appear([1, 1])), guardian.ref);
    const self = guardian.ref.get(cleared);
    assert.equal(mode(self), 2);
    assert.equal(targeting.healing(member.ref.get(cleared))(cleared)(self), true);
    assert.equal(ep.deal(cleared, injury).value.type, "APPLIED");
    assert.equal(hp(hit(cleared, guardian.ref, "TRUE"), guardian.ref), 11992 - 100);
    const next = advanceTo(cleared, 110);
    assert.equal(hp(next, first.ref), hp(after, first.ref) - 600);
    assert.equal(first.ref.get(next).elemental.ep.BURN, first.ref.get(after).elemental.ep.BURN);
    assert.equal(hp(hit(next, first.ref, "ELEMENTAL"), first.ref), hp(next, first.ref) - 120);
});

for (const form of [1, 2]) {
    test(`mode ${form} flame waits for the link, burns on each pulse and ends on target loss`, () => {
        const primary = target(battle(), [1.5, 1], burnable);
        const air = target(primary.state, [1.9, 1], { ...burnable, layer: { type: "AIR" } });
        const guardian = summon(air.state, form === 1 ? null : ordinaryBond);
        const before = advanceTo(guardian.state, 480);
        assert.equal(hp(before, primary.ref), 6400);
        const after = advanceTo(before, 515);
        assert.equal(hp(after, primary.ref), 5680);
        assert.equal(primary.ref.get(after).elemental.ep.BURN, 40);
        assert.equal(hp(after, air.ref), form === 1 ? 6400 : 9280);
        assert.equal(air.ref.get(after).elemental.ep.BURN, form === 1 ? 280 : 760);
        const released = remove(after, primary.ref, { reason: "RETREAT" });
        const resumed = advanceTo(released, 575);
        assert.equal(hp(resumed, air.ref), hp(after, air.ref) - 600);
    });
}

test("each flame skill pulses once across casters and all lines break on same-tick disappearance", () => {
    const primary = target(battle(), [1.5, 1], { vitality: vitality(30000) });
    let state = primary.state;
    for (const bond of [null, null, ordinaryBond, ordinaryBond]) {
        state = summon(state, bond).state;
    }
    const before = advanceTo(state, 480);
    const linked = advanceTo(before, 490);
    assert.equal(hp(linked, primary.ref), hp(before, primary.ref) - 2 * 360);
    const absent = update(linked, primary.ref, disappear());
    const returned = update(absent, primary.ref, appear([1.5, 1]));
    assert.equal(hp(advanceTo(returned, 550), primary.ref), hp(linked, primary.ref) - 4 * 600);
});

test("the last splash still hits nearby flyers when its center dies", () => {
    const primary = target(battle(), [1.5, 1], { vitality: vitality(3800) });
    const air = target(primary.state, [1.9, 1], { layer: { type: "AIR" } });
    const guardian = summon(air.state, ordinaryBond);
    const after = advanceTo(guardian.state, 490);
    assert.equal(primary.ref.get(after), undefined);
    assert.equal(hp(after, air.ref), 9640);
});

test("an uninterrupted link expires and normal attacks resume", () => {
    const primary = target(battle(), [1.5, 1]);
    const guardian = summon(primary.state);
    const linked = advanceTo(guardian.state, 680);
    assert.equal(hp(linked, primary.ref), 6400 - 7 * 360);
    assert.equal(hp(advanceTo(linked, 720), primary.ref), hp(linked, primary.ref) - 600);
});
