// Contract: [妮芙](../../../../../../../docs/content/operators/caster/primal-caster/nymph.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/nymph/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/nymph/unit.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { completed } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { isFeared } from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { reduceDuration } from "../../../../../dist/core/unit/capability/elemental/index.js";
import {
    resolveAttack,
    setHitRateContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const enemy = { elemental: elemental(enemyBursts), vitality: vitality(100000) };
const x = { id: "uniequip_002_nymph", level: 3 };
const y = { id: "uniequip_003_nymph", level: 3 };

function setup(skillIndex, module = null, potential = 1) {
    const p = resolve(
        { elite: 2, level: 90, potential, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(p), [1, 1]), p };
}

function injure(state, target, power = 1000, type = "NECROSIS") {
    return ep.deal(state, {
        source: null,
        target,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type, power },
    }).state;
}

const hits = (state, target) =>
    state.events.filter((event) => event.type === "DAMAGE" && event.target === target);
const attack = (state, host) => resolveAttack(state, host.get(state));

function traveller(state, position, overrides = {}) {
    return target(
        state,
        position,
        {
            ...enemy,
            route: { alwaysCheckCurrentPoint: true },
            locomotion: {
                speed: attribute(0),
                halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
            },
            ...overrides,
        },
        {
            locomotion: { mode: "WALK" },
            route: {
                plan: { startPosition: position, checkpoints: [], destination: null },
                offset: [0, 0],
            },
        },
    );
}

test("S1 starts necrosis before Lost Soul checks at +3 ticks, and only the next shot gets the pre-hit", () => {
    const { state, ref: host, p } = setup(0);
    const victim = target(state, [2, 1], enemy);
    const cast = chargeAndRequest(injure(victim.state, victim.ref, 950), host, 100);
    const first = advanceUntil(cast, (s) => s.events.some((e) => e.type === "ELEMENTAL_BURST"), 30);
    assert.deepEqual(
        hits(first, victim.ref).map((e) => e.damageType),
        ["ARTS"],
    );
    near(hits(first, victim.ref)[0].amount, p.attributes.attack * 2.1);
    const pulse = advanceUntil(first, (s) => hits(s, victim.ref).length > 0, 3);
    assert.equal(pulse.tick - first.tick, 3);
    near(hits(pulse, victim.ref)[0].amount, attack(pulse, host) * 0.4);
    const release = advanceUntil(
        pulse,
        (s) => s.events.some((e) => e.type === "ACTION_RELEASED"),
        48,
    );
    const next = advanceTo(release, release.tick + 3);
    assert.deepEqual(
        hits(next, victim.ref).map((e) => e.damageType),
        ["ELEMENTAL", "ARTS"],
    );
    near(hits(next, victim.ref)[0].amount, attack(next, host) * 0.5);
    const ended = skills.finish(release, skills.ref(host.get(release).skill.activation));
    const late = advanceTo(ended, next.tick);
    assert.deepEqual(
        hits(late, victim.ref).map((e) => e.damageType),
        ["ARTS"],
    );
    near(hits(late, victim.ref)[0].amount, attack(late, host));
});

test("S1 converts accepted arts damage while S2 converts only HP lost above the survival floor", () => {
    for (const index of [0, 1]) {
        const { state, ref: host, p } = setup(index);
        const victim = target(state, [2, 1], { ...enemy, vitality: vitality(61) });
        const protectedState = install(victim.state, victim.ref, undead, {
            source: null,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "INFINITE" },
        }).state;
        const first = advanceUntil(
            chargeAndRequest(protectedState, host, 100),
            (s) => hits(s, victim.ref).length > 0,
            30,
        );
        near(hits(first, victim.ref)[0].amount, 60);
        near(
            first.events.find((e) => e.type === "ELEMENTAL_INJURY").amount,
            index === 0 ? p.attributes.attack * 2.1 * 0.15 : 60 * 0.25,
        );
    }
});

test("Lost Soul is independent per caster and ends on departure or recovery end", () => {
    const { state, ref: first, p } = setup(1);
    const second = placeOperator(state, create(p), [1, 0]);
    const victim = target(second.state, [7, 1], enemy);
    let s = injure(victim.state, victim.ref);
    for (const source of [first, first, second.ref]) {
        s = damage(s, {
            source,
            target: victim.ref,
            attackHit: null,
            parameters: parameters(10, "ARTS"),
        }).state;
    }
    const pulse = advanceUntil(s, (current) => hits(current, victim.ref).length > 0, 4);
    assert.equal(hits(pulse, victim.ref).length, 2);
    const one = advanceTo(remove(pulse, first, { reason: "RETREAT" }), pulse.tick + 30);
    assert.equal(hits(one, victim.ref).length, 1);
    near(hits(one, victim.ref)[0].amount, p.attributes.attack * 0.4);
    const ended = reduceDuration(one, victim.ref, 450);
    const hp = victim.ref.get(ended).vitality.health.hp;
    near(victim.ref.get(advanceTo(ended, ended.tick + 30)).vitality.health.hp, hp);
});

test("Key counts starts in current range, never an existing recovery moving in", () => {
    const { state, ref: host, p } = setup(0);
    const far = target(state, [7, 1], enemy);
    const moved = update(injure(far.state, far.ref), far.ref, setPosition([2, 1]));
    const other = target(moved, [2, 1], enemy);
    const burn = injure(other.state, other.ref, 1000, "BURN");
    near(attack(advanceTo(burn, 5), host), p.attributes.attack);
    const fresh = target(burn, [3, 1], enemy);
    near(attack(injure(fresh.state, fresh.ref), host), p.attributes.attack * 1.02);
});

test("PRI-X counts distant bursts and grants speed at ten even with a twelve-stack cap", () => {
    const { state, ref: host, p } = setup(1, x, 5);
    let s = state;
    for (let i = 1; i <= 13; i++) {
        const next = target(s, [7, 1], enemy);
        s = injure(next.state, next.ref);
        if (i === 9 || i === 10)
            near(resolveSpeed(host.get(s)), p.attributes.attackSpeed + (i === 10 ? 12 : 0));
    }
    near(attack(s, host), p.attributes.attack * 1.36);
});

test("S2 needs a target, releases once and fears only the locked victim before a delayed area hit", () => {
    const { state, ref: host, p } = setup(1);
    const charged = skills.modify(state, host, 100, false).state;
    assert.equal(skills.request(charged, skills.ref(host.get(charged).skill)).value, false);
    const outside = target(charged, [5, 1], enemy);
    const primary = traveller(outside.state, [3, 1]);
    const cast = chargeAndRequest(primary.state, host, 100);
    const nearby = traveller(cast, [3, 2]);
    const release = advanceUntil(
        nearby.state,
        (s) => s.events.some((e) => e.type === "ACTION_RELEASED"),
        9,
    );
    assert.equal(release.tick, 9);
    const first = advanceUntil(release, (s) => hits(s, primary.ref).length > 0, 10);
    assert.ok(isFeared(first, primary.ref));
    near(hits(first, primary.ref)[0].amount, p.attributes.attack * 4);
    assert.equal(hits(first, nearby.ref).length, 0);
    const splash = advanceUntil(first, (s) => hits(s, primary.ref).length > 0, 10);
    assert.equal(splash.tick - first.tick, 10);
    assert.equal(hits(splash, nearby.ref).length, 1);
    assert.equal(isFeared(splash, nearby.ref), false);
    near(outside.ref.get(splash).vitality.health.hp, 100000);
    assert.deepEqual(
        hits(splash, primary.ref).map((e) => e.damageType),
        ["ARTS", "ELEMENTAL"],
    );
    assert.ok(host.get(advanceTo(splash, 33)).skill.activation);
    assert.equal(host.get(advanceTo(splash, 34)).skill.activation, null);
    near(host.get(splash).skill.sp.value, p.skill.sp.cost.default);
});

test("S2 excludes characters from fear and loses its pending explosion with the caster", () => {
    const { state, ref: host } = setup(1);
    const victim = traveller(state, [3, 1], {
        profession: { base: "CASTER", sub: "PRIMAL_CASTER", extra: [] },
    });
    const first = advanceUntil(
        chargeAndRequest(victim.state, host, 100),
        (s) => hits(s, victim.ref).length > 0,
        20,
    );
    assert.equal(isFeared(first, victim.ref), false);
    const hp = victim.ref.get(first).vitality.health.hp;
    near(
        victim.ref.get(advanceTo(remove(first, host, { reason: "RETREAT" }), first.tick + 12))
            .vitality.health.hp,
        hp,
    );
});

test("S2 fear precedes a missed shot and neither failed strike can start Lost Soul", () => {
    const { state, ref: host } = setup(1);
    const victim = traveller(state, [3, 1]);
    const missed = update(
        injure(victim.state, victim.ref),
        host,
        setHitRateContribution("ARTS", {
            id: "test/miss",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    const first = advanceUntil(
        chargeAndRequest(missed, host, 100),
        (s) => isFeared(s, victim.ref),
        20,
    );
    near(hits(first, victim.ref)[0].amount, 0);
    const splash = advanceTo(first, first.tick + 10);
    near(hits(splash, victim.ref)[0].amount, 0);
    near(victim.ref.get(advanceTo(splash, splash.tick + 4)).vitality.health.hp, 100000);
});

test("S2 upgrades a weaker soul immediately after arts and preserves its 30-tick clock through splash", () => {
    const { state, ref: host } = setup(1);
    const victim = target(state, [2, 1], enemy);
    let s = injure(victim.state, victim.ref);
    s = damage(s, {
        source: host,
        target: victim.ref,
        attackHit: null,
        parameters: parameters(10, "ARTS"),
    }).state;
    const weak = advanceTo(s, 4);
    near(hits(weak, victim.ref)[0].amount, attack(weak, host) * 0.4);
    const first = advanceUntil(
        chargeAndRequest(weak, host, 100),
        (s) => hits(s, victim.ref).length > 0,
        20,
    );
    assert.deepEqual(
        hits(first, victim.ref).map((e) => e.damageType),
        ["ARTS", "ELEMENTAL"],
    );
    near(hits(first, victim.ref)[1].amount, attack(first, host));
    assert.deepEqual(
        hits(advanceTo(first, first.tick + 10), victim.ref).map((e) => e.damageType),
        ["ARTS"],
    );
    const next = advanceTo(first, first.tick + 30);
    near(hits(next, victim.ref)[0].amount, attack(next, host));
});

test("PRI-Y replaces the parent of S2's enhanced soul and keeps the ordinary 0.7-second pulses", () => {
    const { state, ref: host } = setup(1, y);
    const victim = target(state, [2, 1], enemy);
    const cast = chargeAndRequest(injure(victim.state, victim.ref, 300), host, 100);
    const first = advanceUntil(cast, (s) => hits(s, victim.ref).length > 0, 20);
    assert.deepEqual(
        hits(first, victim.ref).map((e) => e.damageType),
        ["ARTS"],
    );
    const pulse = advanceTo(first, first.tick + 3);
    near(hits(pulse, victim.ref)[0].amount, attack(pulse, host) * 0.4);
    const next = advanceTo(pulse, pulse.tick + 21);
    near(hits(next, victim.ref)[0].amount, attack(next, host) * 0.4);
});

test("S3 opens for eight ticks and resolves zero arts then BUFF damage separately on the recovering target", () => {
    const { state, ref: host, p } = setup(2);
    const ground = target(state, [4, 2], enemy);
    const air = target(ground.state, [4, 0], { ...enemy, layer: { type: "AIR" } });
    const nodes = [];
    let s = update(
        injure(air.state, air.ref),
        air.ref,
        setHook(completed, {
            id: "test/observe",
            priority: 0,
            invoke(battle, { request, outcome }) {
                nodes.push([request.parameters.type, request.attackType, outcome.type]);
                return { state: battle, value: undefined };
            },
        }),
    );
    s = chargeAndRequest(s, host, 100);
    s = advanceTo(s, 8);
    assert.equal(host.get(s).skill.activation, null);
    s = advanceTo(s, 9);
    near(resolveSpeed(host.get(s)), p.attributes.attackSpeed + 60);
    near(attack(s, host), p.attributes.attack * 3.2);
    const release = advanceUntil(
        s,
        (current) => current.events.some((e) => e.type === "ACTION_RELEASED"),
        10,
    );
    assert.equal(release.tick, 19);
    const impact = advanceUntil(release, (current) => hits(current, ground.ref).length > 0, 11);
    assert.deepEqual(nodes, [
        ["ARTS", "NORMAL", "REJECTED"],
        ["ELEMENTAL", "BUFF", "APPLIED"],
    ]);
    assert.equal(hits(impact, ground.ref)[0].damageType, "ARTS");
    near(hits(impact, air.ref)[0].amount, attack(impact, host));
    assert.ok(!impact.events.some((e) => e.type === "ELEMENTAL_INJURY"));
    const ended = skills.finish(impact, skills.ref(host.get(impact).skill.activation));
    near(attack(ended, host), p.attributes.attack);
    assert.deepEqual(host.get(ended).range.tiles, p.range);
});
