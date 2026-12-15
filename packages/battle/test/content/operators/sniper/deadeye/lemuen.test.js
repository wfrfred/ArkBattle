// Contract: [Lemuen](../../../../../../../docs/content/operators/sniper/deadeye/lemuen.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/sniper/deadeye/lemuen/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/deadeye/lemuen/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { dodge } from "../../../../../dist/core/effects/protection/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { setContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update, setPosition } from "../../../../../dist/core/unit/index.js";

const x = { id: "uniequip_003_lemuen", level: 3 };
const y = { id: "uniequip_002_lemuen", level: 3 };

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, trust: 100, potential: 5, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [1, 1]), p };
}

function evade({ state, ref }) {
    return effects.install(state, ref, dodge(1, ["PHYSICAL"]), {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

function failRound(state, source) {
    return update(
        state,
        source,
        offense.setHitRateContribution("PHYSICAL", {
            id: "test/fail",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
}

function active(state, source) {
    return source.get(state).skill.activation;
}

function stop(state, source) {
    const result = skills.operate(state, active(state, source).ref, "STOP");
    assert.ok(result.value);
    return result.state;
}

function hit(state) {
    return state.events.find((event) => event.type === "DAMAGE");
}

test("Default shots skip the repeated opening and DEA-Y checks even a dodged shot", () => {
    const actor = setup(0, y);
    const enemy = target(actor.state, [2, 1]);
    const released = (s) => s.events.some((e) => e.type === "ACTION_RELEASED");
    const first = advanceUntil(evade(enemy), released, 20);
    assert.equal(actor.ref.get(first).skill.sp.value, 1);
    const checked = advanceTo(first, first.tick + 6);
    assert.equal(actor.ref.get(checked).skill.sp.value, 2);
    assert.equal(enemy.ref.get(checked).vitality.health.hp, 10000);
    const again = advanceUntil(checked, released, 90);
    assert.ok(again.tick - first.tick < 81);
});

test("Shared sight restarts unfinished pursuit, then DEA-X retains the mark beyond sight until departure", () => {
    const actor = setup(0, x);
    const scout = placeOperator(
        actor.state,
        {
            id: "scout",
            hooks: Hooks.empty(),
            side: { value: "ALLY" },
            tags: { groups: ["laterano"], filters: [] },
            occupancy: { slot: "OCCUPANT" },
            range: { tiles: [[2, 0]] },
            facing: { restrictions: [] },
        },
        [4, 1],
    );
    const enemy = target(scout.state, [6, 1], {
        rank: { value: "BOSS" },
        vitality: vitality(50000),
    });
    let state = advanceTo(enemy.state, 80);
    state = step(update(state, enemy.ref, setPosition([0, 1])), []);
    state = advanceTo(update(state, enemy.ref, setPosition([6, 1])), 150);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 50000);
    state = update(state, enemy.ref, disappear());
    state = advanceTo(update(state, enemy.ref, appear([6, 1])), 250);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 50000);
    state = advanceTo(state, 275);
    state = effects.clear(state, enemy.ref);
    state = update(state, enemy.ref, disappear());
    state = update(state, enemy.ref, appear([7, 1]));
    const strike = (s, source) =>
        damage.deal(
            s,
            damage.createRequest({
                source,
                target: enemy.ref,
                attackHit: null,
                applyWay: "RANGED",
                parameters: { type: "TRUE", attack: { power: 100 } },
            }),
        ).state;
    near(hit(strike(state, scout.ref)).amount, 125);
    state = remove(state, scout.ref, { reason: "SCRIPT" });
    state = advanceUntil(state, hit, 110);
    near(hit(state).amount, actor.p.attributes.attack * 1.15 * 1.35);
    state = remove(state, actor.ref, { reason: "SCRIPT" });
    assert.ok(!effects.forHost(state, enemy.ref).some((e) => e.source === actor.ref));
});

test("Extradition raises attack immediately but samples separate self and ally budgets at activation", () => {
    const actor = setup(1, y);
    let state = chargeAndRequest(actor.state, actor.ref, 100);
    state = advanceTo(state, 451);
    near(offense.resolveAttack(state, actor.ref.get(state)), actor.p.attributes.attack * 1.88);
    assert.equal(active(state, actor.ref).duration.initial, 7);
    state = chargeAndRequest(stop(state, actor.ref), actor.ref, 100);
    assert.equal(active(state, actor.ref).duration.initial, 9);
    const ally = placeOperator(state, create(actor.p), [3, 1]);
    state = chargeAndRequest(ally.state, ally.ref, 100);
    assert.equal(active(state, ally.ref).duration.initial, 8);
    state = remove(state, actor.ref, { reason: "SCRIPT" });
    assert.equal(active(state, ally.ref).duration.initial, 8);
    state = chargeAndRequest(stop(state, ally.ref), ally.ref, 100);
    assert.equal(active(state, ally.ref).duration.initial, 7);
});

test("S1 spends one round on two targets and waits for both final shots", () => {
    const actor = setup(0);
    const one = target(actor.state, [2, 1], { vitality: vitality(50000) });
    const two = target(one.state, [4, 1], { vitality: vitality(50000) });
    // Seed 7 puts the first two draws on opposite sides of 3%.
    let state = update(
        two.state,
        actor.ref,
        offense.setHitRateContribution("PHYSICAL", {
            id: "test/shared-hit",
            group: null,
            value: [modifier({ finalScaler: 0.03 })],
        }),
    );
    state = skills.modify(state, actor.ref, 100, false).state;
    state = advanceUntil(state, (s) => active(s, actor.ref)?.duration.remaining === 5, 25);
    state = advanceTo(state, state.tick + 10);
    for (const enemy of [one, two])
        near(50000 - enemy.ref.get(state).vitality.health.hp, actor.p.attributes.attack * 2.1);
    state = update(
        state,
        actor.ref,
        offense.removeHitRateContribution("PHYSICAL", "test/shared-hit"),
    );
    state = advanceUntil(state, (s) => active(s, actor.ref)?.duration.remaining === 0, 450);
    assert.equal(projectiles.all(state).toArray().length, 2);
    state = advanceUntil(state, (s) => !active(s, actor.ref), 25);
    assert.equal(projectiles.all(state).toArray().length, 0);
    near(50000 - two.ref.get(state).vitality.health.hp, 6 * actor.p.attributes.attack * 2.1);
});

test("S2 fires free ordinary shots, then prioritizes a lethal wanted target through dodge but not a failed round", () => {
    const actor = setup(1);
    const ordinary = target(actor.state, [2, 1], { vitality: vitality(100000) });
    const boss = target(ordinary.state, [3, 1], {
        rank: { value: "ELITE" },
        vitality: vitality(3000, { defense: attribute(100) }),
    });
    let state = chargeAndRequest(evade(boss), actor.ref, 100);
    state = advanceTo(state, 180);
    assert.equal(active(state, actor.ref).duration.remaining, 7);
    assert.ok(ordinary.ref.get(state).vitality.health.hp < 100000);
    const shot = advanceUntil(state, (s) => active(s, actor.ref).duration.remaining === 6, 60);
    assert.equal(boss.ref.get(shot).vitality.health.hp, 3000);
    assert.equal(boss.ref.get(advanceTo(shot, shot.tick + 10)), undefined);
    state = advanceTo(failRound(state, actor.ref), shot.tick + 10);
    assert.equal(active(state, actor.ref).duration.remaining, 6);
    assert.equal(boss.ref.get(state).vitality.health.hp, 3000);
});

test("S2 caches full aim power before STOP, with live defense at impact", () => {
    const actor = setup(1);
    const enemy = target(actor.state, [4, 1], {
        rank: { value: "BOSS" },
        vitality: vitality(100000),
    });
    let state = advanceTo(enemy.state, 181);
    state = chargeAndRequest(state, actor.ref, 100);
    const shot = advanceUntil(state, (s) => active(s, actor.ref).duration.remaining === 6, 125);
    assert.ok(shot.tick - state.tick >= 115);
    state = update(
        stop(shot, actor.ref),
        enemy.ref,
        setContribution("defense", {
            id: "test/armor",
            group: null,
            value: [modifier({ addition: 500 })],
        }),
    );
    state = advanceUntil(state, hit, 15);
    near(hit(state).amount, (actor.p.attributes.attack * 1.7 * 4.25 - 500) * 1.18);
});

test("S3 revisits only after a full pass, preserves lost positions and dispatches independent salvos after STOP", () => {
    const actor = setup(2);
    const first = target(actor.state, [2, 1], { vitality: vitality(50000) });
    const second = target(first.state, [4, 1], {
        vitality: vitality(50000, { defense: attribute(100) }),
    });
    let state = chargeAndRequest(failRound(second.state, actor.ref), actor.ref, 100);
    state = advanceUntil(state, (s) => active(s, actor.ref)?.duration.remaining === 2, 60);
    assert.deepEqual(
        projectiles
            .all(state)
            .map((p) => p.position)
            .toArray(),
        [
            [2, 1],
            [4, 1],
            [2, 1],
        ],
    );
    state = remove(state, first.ref, { reason: "EXIT" });
    const replacement = target(state, [2, 1], { vitality: vitality(50000) });
    const outer = target(replacement.state, [2, 2.2], { vitality: vitality(50000) });
    state = step(stop(outer.state, actor.ref), []);
    state = skills.modify(state, actor.ref, 100, false).state;
    assert.ok(!skills.canActivate(state, actor.ref.get(state).skill.ref, null));
    const power = actor.p.attributes.attack;
    const boosted = update(
        state,
        actor.ref,
        offense.setAttackContribution({
            id: "test/late-attack",
            group: null,
            value: [modifier({ addition: 1000 })],
        }),
    );
    const firstBlast = advanceUntil(boosted, hit, 15);
    near(50000 - replacement.ref.get(firstBlast).vitality.health.hp, power * 4.5);
    assert.equal(second.ref.get(firstBlast).vitality.health.hp, 50000);
    state = remove(state, actor.ref, { reason: "SCRIPT" });
    state = advanceTo(state, state.tick + 40);
    near(50000 - replacement.ref.get(state).vitality.health.hp, 2 * power * 4.5);
    near(50000 - outer.ref.get(state).vitality.health.hp, 2 * power * 3);
    near(50000 - second.ref.get(state).vitality.health.hp, power * 4.5 - 100);
});

test("S3 holds empty locks, discards marks on retreat and reopens after the automatic closing action", () => {
    const actor = setup(2);
    let state = advanceTo(chargeAndRequest(actor.state, actor.ref, 100), 45);
    assert.equal(active(state, actor.ref).duration.remaining, 5);
    const enemy = target(state, [2, 1], { vitality: vitality(50000) });
    state = advanceUntil(enemy.state, (s) => active(s, actor.ref).duration.remaining === 4, 10);
    const withdrawn = remove(state, actor.ref, { reason: "RETREAT" });
    assert.equal(projectiles.all(withdrawn).toArray().length, 0);
    state = advanceUntil(state, (s) => !active(s, actor.ref), 75);
    state = advanceTo(state, state.tick + 65);
    assert.ok(actor.ref.get(state).skill.sp.value >= 2);
    state = chargeAndRequest(state, actor.ref, 100);
    assert.ok(skills.startupExecution(actor.ref.get(state)));
});
