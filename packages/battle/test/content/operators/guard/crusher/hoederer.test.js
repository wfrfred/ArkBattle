// Contract: [Hoederer](../../../../../../../docs/content/operators/guard/crusher/hoederer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { vitality } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import {
    deployOperator, target, chargeAndRequest, advanceTo, advanceUntil, near,
} from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/crusher/hoederer/parameters.js";
import * as hoederer from "../../../../../dist/content/operators/guard/crusher/hoederer/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { queryUnit } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { bind, isStunned, stunImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { damageBlockOnce, invincible, shelter } from "../../../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";

const x = { id: "uniequip_002_hodrer", level: 3 };
const y = { id: "uniequip_003_hodrer", level: 3 };

function setup(skillIndex, module = null) {
    const p = resolve({
        elite: 2, level: 90, potential: 5, trust: 100, module, skillIndex, skillLevel: 10,
    }, tables);
    return { ...deployOperator(hoederer, p, [2, 1], { rngState: 9 }), p };
}

function hit(state, source, target, amount = 100, type = "PHYSICAL") {
    return damage(state, { source, target, attackHit: null, parameters: parameters(amount, type) });
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;

test("S1 keeps its original primary, refreshes the second slot and heals once through a block", () => {
    const { state, ref, p } = setup(0, x);
    const hurt = hit(state, null, ref, 5000, "TRUE").state;
    const first = target(hurt, [3, 1]);
    const second = target(first.state, [3, 1]);
    const shield = effects.install(second.state, first.ref, damageBlockOnce(), effectInitial);
    let current = advanceTo(skills.modify(shield.state, ref, 2, false).state, 6);
    current = update(current, first.ref, setPosition([6, 1]));
    current = update(current, second.ref, setPosition([7, 1]));
    const third = target(current, [3, 1]);
    const fourth = target(third.state, [3, 1]);
    const bound = effects.install(fourth.state, third.ref, bind, effectInitial);
    current = advanceUntil(bound.state, s => hp(s, ref) > hp(hurt, ref), 24);
    near(hp(current, ref) - hp(hurt, ref), p.attributes.maxHp * 0.25 * 1.2);
    assert.equal(shield.value.get(current), undefined);
    near(hp(current, third.ref), 10000 - p.attributes.attack * 2.6 * 1.4 * 1.1);
    near(hp(current, second.ref), 10000);
    near(hp(current, fourth.ref), 10000);
});

test("S2 charges both switches, stuns before the attack formula and keeps its passive", () => {
    const { initial, card, state, ref, p } = setup(1);
    const attack = p.attributes.attack * 1.4;
    near(queryUnit(initial, card, resolveAttack), attack);
    const capacity = unit => blocker.resolveCapacity(unit.definition.blocker, unit.blocker);
    const opening = chargeAndRequest(state, ref, 5);
    assert.equal(capacity(ref.get(opening)), 2);
    const active = advanceUntil(opening, s => capacity(ref.get(s)) === 3, 8);
    assert.equal(resolveBaseInterval(ref.get(active)), 90);
    assert.equal(skills.request(active, ref.get(active).skill.ref).value, false);
    const victim = target(active, [3, 1]);
    const impact = advanceUntil(victim.state, s => isStunned(s, victim.ref), 26);
    near(hp(impact, victim.ref), 10000 - attack * 1.4);
    const off = advanceUntil(chargeAndRequest(impact, ref, 5), s => capacity(ref.get(s)) === 2, 8);
    assert.equal(resolveBaseInterval(ref.get(off)), 75);
    near(resolveAttack(off, ref.get(off)), attack);
    assert.equal(skills.request(off, ref.get(off).skill.ref).value, false);
});

test("X3 boosts rear physical output independently of shelter competition and follows contact", () => {
    const { state, ref } = setup(0, x);
    const rear = target(state, [1, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const victim = target(rear.state, [6, 1]);
    const inside = advanceTo(victim.state, 2);
    near(hit(inside, victim.ref, rear.ref).value.application.hpLoss, 69);
    const stronger = effects.install(inside, rear.ref, shelter(0.5), effectInitial).state;
    near(hit(stronger, victim.ref, rear.ref).value.application.hpLoss, 50);
    near(hit(stronger, rear.ref, victim.ref).value.application.hpLoss, 110);
    near(hit(stronger, rear.ref, victim.ref, 100, "ARTS").value.application.hpLoss, 100);
    const outside = advanceTo(update(inside, rear.ref, setPosition([3, 1])), 4);
    near(hit(outside, rear.ref, victim.ref).value.application.hpLoss, 100);
    near(hit(outside, victim.ref, rear.ref).value.application.hpLoss, 100);
    const gone = remove(inside, ref, { reason: "RETREAT" });
    near(hit(gone, rear.ref, victim.ref).value.application.hpLoss, 100);
});

test("Y3 marks before damage even under immunity and never refreshes on a new block", () => {
    const { state, ref } = setup(0, y);
    const ally = target(state, [5, 1], {
        side: { value: "ALLY" }, blocker: ref.get(state).definition.blocker,
    });
    const victim = target(ally.state, [5.2, 1], { blockable: { volume: 1, restrictions: [] } });
    const held = blocking.acquire(victim.state, ally.ref, victim.ref);
    const normal = hit(held, ref, victim.ref);
    near(normal.value.application.hpLoss, 160 * 1.1);
    assert.ok(isStunned(normal.state, victim.ref));

    const immune = effects.install(held, victim.ref, stunImmunity, effectInitial);
    near(hit(immune.state, ref, victim.ref).value.application.hpLoss, 130 * 1.1);
    const shield = effects.install(immune.state, victim.ref, damageBlockOnce(), effectInitial);
    const blocked = hit(shield.state, ref, victim.ref);
    assert.equal(blocked.value.type, "CANCELLED");
    assert.equal(isStunned(blocked.state, victim.ref), false);
    const vulnerable = effects.remove(advanceTo(blocked.state, blocked.state.tick + 76), immune.value);
    const released = blocking.release(vulnerable, [victim.ref.get(vulnerable).blockable.relation]);
    const heldAgain = blocking.acquire(released, ally.ref, victim.ref);
    near(hit(heldAgain, ref, victim.ref).value.application.hpLoss, 130 * 1.1);
    const withoutParent = effects.clear(heldAgain, ref);
    assert.equal(effects.forHost(withoutParent, victim.ref).some(effect => effect.source === ref), false);
    const cleared = effects.clear(heldAgain, victim.ref);
    near(hit(cleared, ref, victim.ref).value.application.hpLoss, 160 * 1.1);
});

function startS3() {
    const { state, ref, p } = setup(2, y);
    const opening = chargeAndRequest(state, ref, 10);
    const active = advanceUntil(opening, s => ref.get(s).skill.activation !== null, 47);
    return { active, ref, p };
}

test("S3 reaches two tiles, heals once at boosted MaxHP and rolls stun per target before damage", () => {
    const { active, ref, p } = startS3();
    const unit = ref.get(active);
    const max = resolveMaxHp(unit.definition.vitality, unit.vitality);
    near(max, p.attributes.maxHp * 1.6);
    const hurt = hit(active, null, ref, 2000, "TRUE").state;
    const first = target(hurt, [4, 1]);
    const second = target(first.state, [4, 1]);
    const impact = advanceUntil(second.state, s => hp(s, first.ref) < 10000, 25);
    near(hp(impact, ref) - hp(hurt, ref), max * 0.05);
    near(hp(impact, first.ref), 10000 - p.attributes.attack * 2.2 * 1.6);
    near(hp(impact, second.ref), 10000 - p.attributes.attack * 2.2 * 1.3);
    const tick = advanceTo(impact, impact.tick + 30);
    near(hp(tick, first.ref), hp(impact, first.ref) - 200);
    const ended = skills.finish(tick, ref.get(tick).skill.activation.ref);
    near(hp(advanceTo(ended, ended.tick + 31), first.ref), hp(tick, first.ref));
});

test("S3 burns a blocked attacker on its original clock without source or kill credit", () => {
    const { active, ref } = startS3();
    const pulses = [];
    const hooks = Hooks.empty().set(targetApplied, {
        id: "test/burn", priority: 0,
        invoke(state, { request }) {
            pulses.push(request);
            return { state, value: undefined };
        },
    });
    const enemy = target(active, [6, 1], { hooks, vitality: vitality(200) });
    const shield = effects.install(enemy.state, ref, damageBlockOnce(100), effectInitial);
    const blocked = hit(shield.state, enemy.ref, ref);
    assert.equal(blocked.value.type, "CANCELLED");
    const again = hit(advanceTo(blocked.state, active.tick + 15), enemy.ref, ref);
    const before = advanceTo(again.state, active.tick + 29);
    near(hp(before, enemy.ref), 200);
    const tick = advanceTo(before, active.tick + 31);
    assert.equal(enemy.ref.get(tick), undefined);
    near(hp(tick, ref), hp(before, ref) - 100);
    assert.equal(pulses.length, 1);
    const [pulse] = pulses;
    assert.deepEqual([pulse.source, pulse.killer, pulse.attackType, pulse.applyWay, pulse.attackHit],
        [null, null, "BUFF", "NONE", null]);
    const protectedEnemy = effects.install(enemy.state, enemy.ref, invincible, effectInitial);
    const safe = hit(protectedEnemy.state, enemy.ref, ref).state;
    near(hp(advanceTo(safe, safe.tick + 31), enemy.ref), 200);
});

test("S3 loss is lethal at exactly 100 HP", () => {
    const { active, ref } = startS3();
    const low = hit(active, null, ref, hp(active, ref) - 100, "TRUE").state;
    const after = advanceTo(low, active.tick + 30);
    assert.equal(ref.get(after), undefined);
});
