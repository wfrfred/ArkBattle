// Contract: [Viy](../../../../../../../docs/content/operators/caster/mystic-caster/viy.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { vitality } from "../../../../helpers/attribute.js";
import { resolve } from "../../../../../dist/content/operators/caster/mystic-caster/viy/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mystic-caster/viy/unit.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { spareAmmo } from "../../../../../dist/core/effects/skill.js";
import { all } from "../../../../../dist/core/projectile/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { update, setHook } from "../../../../../dist/core/unit/index.js";

const y = { id: "uniequip_002_veen", level: 3 };
function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, skillIndex, skillLevel: 10, potential: 1, trust: 100, module },
        tables,
    );
    const { state, ref } = placeOperator(battle([], { rngState: 1 }), create(p), [1, 1]);
    const energy = (s) => ref.get(s).action.actions.get("viy/charge").state.energy;
    return { state, ref, p, energy, store: (s, n) => advanceUntil(s, (b) => energy(b) === n, 900) };
}
const enemy = (s, pos = [3, 1]) => target(s, pos, { vitality: vitality(100000) });
const damage = (s) => s.events.filter((e) => e.type === "DAMAGE");
const launch = (s) => advanceUntil(s, (b) => all(b).some(() => true), 120);

test("Viy Y gives speed at one energy while her stance changes at three and resets at launch", () => {
    const { ref, state, store, p } = setup(1, y);
    const { attack, attackSpeed } = p.attributes;
    const two = store(state, 2);
    near(resolveSpeed(ref.get(two)), attackSpeed + 15 + 30);
    near(resolveAttack(two, ref.get(two)), attack);
    const three = store(two, 3);
    near(resolveSpeed(ref.get(three)), attackSpeed + 30);
    near(resolveAttack(three, ref.get(three)), attack * 1.1);
    const fired = launch(enemy(three).state);
    near(resolveSpeed(ref.get(fired)), attackSpeed + 15);
    near(resolveAttack(fired, ref.get(fired)), attack);
});

test("S1 activates automatically and a marked enemy permits charging for the same caster only", () => {
    const { ref, state, p, store } = setup(0);
    const first = enemy(skills.modify(state, ref, 100, false).state);
    const active = advanceUntil(first.state, (s) => ref.get(s).skill.activation !== null, 10);
    near(resolveSpeed(ref.get(active)), p.attributes.attackSpeed + 115);
    const hit = advanceUntil(active, (s) => damage(s).length > 0, 40);
    const second = placeOperator(hit, create(p), [1, 0]);
    const next = store(second.state, 1);
    assert.ok(damage(advanceTo(hit, hit.tick + 30)).some((e) => e.amount === 90));
    assert.ok(second.ref.get(next).action.actions.get("normal-attack").execution);
});

test("S2 snapshots each launch after earlier stacks and the merged volley caps one Y damage timer", () => {
    const { ref, state, p, store } = setup(1, y);
    const charged = store(state, 8);
    const victim = enemy(charged);
    const fired = launch(chargeAndRequest(victim.state, ref, 100));
    const shots = all(fired).toArray();
    assert.deepEqual(
        shots.map((x) => x.definition.id.split("veen_s2")[1]),
        ["_merged", "_merged", "_merged_base", "", ""],
    );
    const hit = advanceUntil(fired, (s) => damage(s).length > 0, 15);
    const amounts = damage(hit).map((e) => e.amount);
    assert.equal(amounts.length, 5);
    [3 * 1.1, 3 * 1.55, 2, 2.15, 2.3].forEach((scale, i) =>
        near(amounts[i], p.attributes.attack * scale),
    );
    near(resolveSpeed(ref.get(hit)), p.attributes.attackSpeed + 15 + 9 * 8);
    assert.deepEqual(
        damage(advanceTo(hit, hit.tick + 30)).map((e) => e.amount),
        [480],
    );
    const ended = skills.finish(hit, ref.get(hit).skill.activation.ref);
    near(resolveAttack(ended, ref.get(ended)), p.attributes.attack);
});

function record(state, ref, reports, stop) {
    return update(
        state,
        ref,
        setHook(skills.ammoConsumed, {
            id: "test/report",
            priority: 0,
            invoke(s, { event }) {
                reports.push([event.requested, event.amount, event.current.remaining]);
                return {
                    state: stop ? skills.operate(s, event.ref, "STOP").state : s,
                    value: undefined,
                };
            },
        }),
    );
}

test("S3 debits once and keeps bouncing by hit count then distance after the observer stops it", () => {
    const { state, ref, store, p } = setup(2);
    const reports = [];
    const spare = install(record(state, ref, reports, true), ref, spareAmmo(0.12), {
        ...effectInitial,
        source: ref,
    });
    const charged = store(chargeAndRequest(spare.state, ref, 100), 3);
    assert.deepEqual(reports, []);
    const first = enemy(charged);
    const second = enemy(first.state, [4, 1]);
    const fired = launch(second.state);
    assert.deepEqual(reports, [[3, 2, 25]]);
    assert.equal(ref.get(fired).skill.activation, null);
    const hit = advanceUntil(fired, (s) => damage(s).length > 0, 15);
    const [initial] = damage(hit);
    assert.equal(initial.targetUnitId, first.ref.id);
    const maxWarArt = p.art.power * p.art.limit;
    let current = hit;
    for (const target of [second.ref, second.ref, first.ref]) {
        current = advanceTo(current, current.tick + 15);
        const contacts = damage(current).filter((e) => e.amount > maxWarArt);
        assert.deepEqual(contacts.map((e) => e.targetUnitId), [target.id]);
        near(contacts[0].amount, initial.amount * 1.65);
    }
});

test("S3 reports zero even for the empty opening shot", () => {
    const { state, ref } = setup(2);
    const reports = [];
    launch(chargeAndRequest(record(enemy(state).state, ref, reports, false), ref, 100));
    assert.deepEqual(reports, [[0, 0, 27]]);
});

test("one remaining round launches all ten contacts and each bounce retains the original attack", () => {
    const { state, ref, p, store } = setup(2);
    const reports = [];
    const reduced = update(
        state,
        ref,
        skills.setAmmoContribution({
            id: "test/last",
            group: null,
            value: [{ addition: -26, ratio: 0 }],
        }),
    );
    const full = store(reduced, 9);
    const fired = launch(
        chargeAndRequest(record(enemy(full).state, ref, reports, false), ref, 100),
    );
    assert.equal(all(fired).toArray().length, 1);
    assert.equal(ref.get(fired).skill.activation, null);
    assert.deepEqual(reports, [[1, 1, 0]]);
    let current = advanceUntil(fired, (s) => damage(s).length > 0, 15);
    near(damage(current)[0].amount, p.attributes.attack * 1.1);
    for (let i = 1; i <= 9; i++) {
        current = advanceTo(current, current.tick + 15);
        near(damage(current).find((e) => e.amount > 1000).amount, p.attributes.attack * 1.1 * 1.65);
    }
    assert.equal(all(current).toArray().length, 0);
});
