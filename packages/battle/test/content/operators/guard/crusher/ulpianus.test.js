// Contract: [Ulpianus](../../../../../../../docs/content/operators/guard/crusher/ulpianus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import {
    deployOperator, placeOperator, target, chargeAndRequest, advanceTo, advanceUntil, near,
} from "../../../../helpers/scenario.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/guard/crusher/ulpianus/parameters.js";
import * as ulpianus from "../../../../../dist/content/operators/guard/crusher/ulpianus/unit.js";
import { deepsea } from "../../../../../dist/content/terrain/condition.js";
import * as unitHooks from "../../../../../dist/core/battle/unit-hook.js";
import { canRedeploy } from "../../../../../dist/core/battle/deployment/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { get } from "../../../../../dist/core/battlefield/map/map.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { isBlockFree, isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import { isAllyUntargetable } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { hpRatio, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";

const origin = [1, 1];
const profile = { elite: 2, level: 90, potential: 5, trust: 100, module: null, skillLevel: 10 };

function setup(skillIndex, options = {}, construction = ulpianus) {
    const p = resolve({ ...profile, skillIndex, ...options }, tables);
    return { ...deployOperator(construction, p, origin), p };
}
function hp(state, ref) {
    return ref.get(state).vitality.health.hp;
}
function maxHp(unit) {
    return resolveMaxHp(unit.definition.vitality, unit.vitality);
}
function capacity(unit) {
    return blocker.resolveCapacity(unit.definition.blocker, unit.blocker);
}
function hit(state, target, amount, source = null) {
    return damage(state, { source, target, attackHit: null, parameters: parameters(amount, "TRUE") }).state;
}
function kill(state, source) {
    const enemy = target(state, [0, 0]);
    return hit(enemy.state, enemy.ref, 10000, source);
}
function moved(state, card, previous, limit = 30) {
    return advanceUntil(state, s => card.get(s).units.some(ref => ref !== previous), limit);
}

test("X3 and S2 amplify the pre-damage heal on both sides of the inclusive low HP threshold", () => {
    const { state, ref, p } = setup(1, { module: { id: "uniequip_002_ulpia", level: 3 } });
    const starting = chargeAndRequest(state, ref, 70);
    assert.equal(ref.get(starting).skill.activation, null);
    const active = advanceUntil(starting, s => ref.get(s).skill.activation, 7);
    const unit = ref.get(active);
    assert.equal(capacity(unit), 3);
    near(maxHp(unit), p.attributes.maxHp * 1.6);
    for (const [extra, heal] of [[0, 420], [1, 312]]) {
        const before = applyAdjustment(active, {
            source: null, target: ref, killer: null, delta: maxHp(unit) * 0.6 + extra - hp(active, ref),
        }).state;
        const after = hit(before, ref, 500);
        near(hp(after, ref), hp(before, ref) + heal - 500);
        if (extra === 0) {
            const missed = damage(before, {
                source: null, target: ref, attackHit: "HIT_FAILED", parameters: parameters(500),
            });
            assert.equal(missed.value.type, "CANCELLED");
            near(hp(missed.state, ref), hp(before, ref) + heal);
        }
    }
});

test("Y2 counts other Abyssal Hunters, shares stacks periodically and grants block only once", () => {
    const { state, ref, p } = setup(0, { module: { id: "uniequip_003_ulpia", level: 2 } });
    let current = state;
    for (let i = 0; i < 8; i++) current = kill(current, ref);
    assert.equal(capacity(ref.get(current)), 2);
    const hunter = target(current, [0, 2], {
        side: { value: "ALLY" }, tags: { groups: ["abyssal"], filters: [] },
    });
    current = advanceTo(hunter.state, 4);
    near(maxHp(hunter.ref.get(current)), 10000 + 8 * 77);
    current = kill(current, hunter.ref);
    assert.equal(capacity(ref.get(current)), 3);
    current = kill(current, ref);
    near(resolveAttack(current, ref.get(current)), p.attributes.attack + 350);
    assert.equal(capacity(ref.get(current)), 3);
    near(maxHp(hunter.ref.get(current)), 10000 + 8 * 77);
    current = advanceTo(current, 35);
    near(resolveAttack(current, hunter.ref.get(current)), 10 + 10 * 19.25);
    const gone = remove(current, ref, { reason: "RETREAT" });
    near(maxHp(hunter.ref.get(gone)), 10000);
});

function catchable(state, x, mass, hooks) {
    return target(state, [x, 1], {
        hooks,
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(mass), restrictions: [],
            body: { mass: 1, frictionFactor: 0, shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
    }, { locomotion: { mode: "WALK" } });
}

test("S1 locks the far pair, hits before pulling and holds SP until the last link and ending finish", () => {
    const { state, ref, p } = setup(0);
    const hits = [];
    const hooks = Hooks.empty().set(targetApplied, {
        id: "test/net", priority: 0,
        invoke(battle, { request }) {
            const victim = request.target.get(battle);
            assert.equal(shiftable.isUnbalanced(victim), false);
            hits.push(request.attackHit);
            return { state: battle, value: undefined };
        },
    });
    const charged = skills.modify(state, ref, 4, false).state;
    assert.equal(skills.request(charged, ref.get(charged).skill.ref).value, false);
    const nearEnemy = target(charged, [2, 1]);
    const heavy = catchable(nearEnemy.state, 4, 4, hooks);
    const light = catchable(heavy.state, 3.5, 3, hooks);
    const cast = chargeAndRequest(light.state, ref, 0);
    const flying = advanceUntil(cast, s => projectiles.all(s).some(() => true), 25);
    const linked = advanceUntil(flying, s => hits.length === 2, 12);
    assert.deepEqual(hits, ["HIT", "HIT"]);
    near(hp(linked, nearEnemy.ref), 10000);
    for (const enemy of [heavy, light]) near(hp(linked, enemy.ref), 10000 - p.attributes.attack * 2.7);
    assert.equal(shiftable.isUnbalanced(heavy.ref.get(linked)), false);
    assert.ok(shiftable.isUnbalanced(light.ref.get(linked)));
    const released = advanceUntil(linked, s => !projectiles.all(s).some(() => true), 21);
    assert.ok(light.ref.get(released).position[0] < 3.5);
    const ending = advanceTo(released, released.tick + 28);
    assert.ok(ref.get(ending).skill.activation);
    assert.equal(ref.get(ending).skill.sp.value, 0);
    assert.equal(ref.get(advanceTo(ending, ending.tick + 4)).skill.activation, null);
});

test("S3 hits only at the locked tile, resumes once and returns through deep water with HP and stacks", () => {
    const payments = [];
    const starts = [];
    const observe = list => ({
        id: "test/observe", priority: 0,
        invoke(state, { event }) {
            list.push(event);
            return { state, value: undefined };
        },
    });
    const { state, ref, card, p } = setup(2, { module: { id: "uniequip_003_ulpia", level: 2 } }, {
        ...ulpianus,
        create(p) {
            const definition = ulpianus.create(p);
            return { ...definition, hooks: definition.hooks
                .set(skills.spPaid, observe(payments)).set(skills.activationStarted, observe(starts)) };
        },
    });
    let stacked = state;
    for (let i = 0; i < 9; i++) stacked = kill(stacked, ref);
    const hurt = hit(stacked, ref, maxHp(ref.get(stacked)) / 2);
    const enemy = target(hurt, [5, 1], { vitality: vitality(50000) });
    const cast = chargeAndRequest(enemy.state, ref, 25);
    const active = ref.get(cast).skill.activation;
    const crossing = target(cast, [2, 1]);
    const late = target(crossing.state, [6, 1], { vitality: vitality(50000) });
    const away = moved(late.state, card, ref);
    const owner = card.get(away).units[0];
    const unit = owner.get(away);
    assert.deepEqual(unit.position, [5, 1]);
    near(hp(away, crossing.ref), 10000);
    for (const victim of [enemy, late]) {
        assert.ok(isStunned(away, victim.ref));
        near(hp(away, victim.ref), 50000 - (p.attributes.attack + 9 * 35) * 3.6 * 1.6);
    }
    assert.equal(capacity(unit), 3);
    near(hpRatio(unit), 0.5);
    near(maxHp(unit), (p.attributes.maxHp + 9 * 140) * 1.8);
    assert.equal(unit.skill.sp.value, 0);
    assert.notEqual(unit.skill.activation.ref, active.ref);
    assert.equal(unit.skill.activation.duration.endsAtTick, active.duration.endsAtTick);
    const marker = at(away.battlefield, origin).occupant;
    assert.equal(marker.get(away).definition.id, tokenId);
    assert.ok(isInvincible(away, marker) && isAllyUntargetable(away, marker));
    const changed = updateTile(away, origin, { ...get(away.battlefield.map, origin).state, siteCondition: deepsea });
    const stop = skills.operate(changed, unit.skill.activation.ref, "STOP");
    assert.ok(stop.value && isInvincible(stop.state, owner) && isBlockFree(stop.state, owner));
    const back = moved(stop.state, card, owner, 11);
    const home = card.get(back).units[0];
    assert.equal(at(back.battlefield, origin).occupant, home);
    assert.equal(marker.get(back), undefined);
    assert.equal(home.get(back).skill.sp.value, 0);
    assert.equal(capacity(home.get(back)), 3);
    near(hpRatio(home.get(back)), 0.5);
    near(maxHp(home.get(back)), p.attributes.maxHp + 9 * 140);
    assert.equal(starts.length, 1);
    assert.deepEqual(payments.map(event => event.amount), [25]);
    const returning = hit(back, home, 200);
    near(hp(returning, home), hp(back, home) - 200);
    const ready = advanceTo(returning, returning.tick + 26);
    near(hp(hit(ready, home, 200), home), hp(returning, home) - 40);
    assert.equal(skills.modify(ready, home, 1, false).value.amount, 1);
});

test("cardless S3 resumes and only its own return can bypass the origin site condition", () => {
    const p = resolve({ ...profile, skillIndex: 2 }, tables);
    const { state, ref } = placeOperator(battle(), ulpianus.create(p), origin);
    const cast = chargeAndRequest(state, ref, 25);
    const away = advanceUntil(cast, s => !ref.get(s), 30);
    const host = at(away.battlefield, [7, 1]).occupant;
    const marker = at(away.battlefield, origin).occupant;
    assert.equal(host.get(away).deployable.card, null);
    assert.equal(marker.get(away).definition.owner, host);
    const stop = skills.operate(away, host.get(away).skill.activation.ref, "STOP");
    assert.ok(stop.value);
    const changed = updateTile(stop.state, origin, {
        ...get(stop.state.battlefield.map, origin).state, siteCondition: deepsea,
    });
    const vacant = remove(changed, marker, { reason: "SCRIPT" });
    assert.equal(canRedeploy(vacant, host, origin, null, "EXTERNAL"), false);
    assert.equal(canRedeploy(vacant, host, origin, null, "SELF"), true);
    const back = advanceUntil(changed, s => !host.get(s), 11);
    const home = at(back.battlefield, origin).occupant.get(back);
    assert.equal(home.deployable.card, null);
    assert.equal(home.skill.activation, null);
    assert.equal(home.skill.state.transit.type, "BACK");
    assert.equal(marker.get(back), undefined);
});

test("S3 falls back by one tile or respawns in place and missing markers force defeat", () => {
    const { state, card, ref } = setup(2);
    const cast = chargeAndRequest(state, ref, 25);
    const occupied = target(cast, [7, 1], { occupancy: { slot: "OCCUPANT" }, vitality: vitality(50000) },
        { occupancy: { tile: [7, 1], direction: null } });
    const away = moved(occupied.state, card, ref);
    const owner = card.get(away).units[0];
    assert.deepEqual(owner.get(away).position, [6, 1]);
    const marker = at(away.battlefield, origin).occupant;
    const departed = remove(away, owner, { reason: "RETREAT" });
    assert.equal(marker.get(departed), undefined);
    const lost = remove(away, marker, { reason: "SCRIPT" });
    const ended = skills.finish(lost, owner.get(lost).skill.activation.ref);
    const failed = advanceUntil(ended, s => !owner.get(s), 11);
    assert.equal(card.get(failed).units.length, 0);
    assert.equal(failed.events.find(e => e.type === "UNIT_REMOVED" && e.unit.ref === owner).reason, "DEATH");
    const blocked = updateTile(occupied.state, [6, 1], { ...get(cast.battlefield.map, [6, 1]).state, placement: "NONE" });
    const stayed = moved(blocked, card, ref);
    const replacement = card.get(stayed).units[0];
    assert.equal(at(stayed.battlefield, origin).occupant, replacement);
    assert.ok(replacement.get(stayed).skill.activation);
    const expired = skills.extendTime(stayed, replacement.get(stayed).skill.activation.ref, -750);
    const returned = moved(expired, card, replacement, 13);
    assert.equal(card.get(returned).units[0].get(returned).skill.activation, null);
});


test("stopping S3 during flight preserves the anchor impact but cancels relocation", () => {
    const { state, card, ref, p } = setup(2);
    const enemy = target(state, [6, 1]);
    const cast = chargeAndRequest(enemy.state, ref, 25);
    const flying = advanceUntil(cast, s => projectiles.all(s).some(() => true), 15);
    const stopped = skills.operate(flying, ref.get(flying).skill.activation.ref, "STOP");
    const ended = advanceTo(stopped.state, flying.tick + 15);
    assert.ok(isStunned(ended, enemy.ref));
    near(hp(ended, enemy.ref), 10000 - p.attributes.attack * 1.6);
    assert.equal(card.get(ended).units[0], ref);
});

test("S3 prevents another cast during entry and can return when stopped as the marker enters", () => {
    const { state, card, ref } = setup(2);
    const observed = unitHooks.setHook(state, unitHooks.entered, {
        id: "test/arrival", priority: 0,
        invoke(state, unit) {
            if (unit.definition.id === tokenId) {
                const stop = skills.operate(state, unit.definition.activation, "STOP");
                assert.ok(stop.value);
                return { state: stop.state, value: undefined };
            }
            if (unit.deployable?.card === card && unit.position[0] > origin[0]) {
                const charged = skills.modify(state, unit.ref, 25, false).state;
                const requested = skills.request(charged, unit.skill.ref);
                assert.equal(requested.value, false);
                return { state: requested.state, value: undefined };
            }
            return { state, value: undefined };
        },
    });
    const cast = chargeAndRequest(observed, ref, 25);
    const away = advanceUntil(cast, s => at(s.battlefield, origin).occupant?.get(s)?.definition.id === tokenId, 70);
    const back = advanceTo(away, away.tick + 11);
    const home = at(back.battlefield, origin).occupant;
    assert.ok(home && home !== ref);
    assert.equal(home.get(back).deployable.card, card);
});
