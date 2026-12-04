// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create, createCard } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { cold, stun } from "../../../../../dist/core/effects/control.js";
import { healFree } from "../../../../../dist/core/effects/protection.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { unit } from "../../../../helpers/action-fixture.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { loadTables } from "../../../../../dist/data/load.js";
const tables = await loadTables();

const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const build = overrides => resolve({ ...base, ...overrides }, tables);

function setup(overrides = {}) {
    const config = build(overrides);
    const { state, ref: host } = spawn(fixtureBattle(), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
    return { state, host, config };
}

function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null);
}

function tick(state, host) {
    const current = effects.advance({ ...state, tick: state.tick + 1 });
    return skills.advance(current, host);
}

function timed(ticks, resistable) {
    return {
        ...effectInitial, resistable,
        expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] },
    };
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
}

test("Branch supports S1 and its unlocked talents, not S2 or module X", () => {
    const e0 = build({ elite: 0, level: 1, skillLevel: 1 });
    assert.equal(e0.recoveryRatio, null);
    assert.equal(e0.skill.sp.initial, 4);
    assert.equal(e0.skill.cost, 20);
    assert.equal(e0.skill.defense, 0.6);
    assert.equal(build({ elite: 1, level: 70, skillLevel: 7 }).recoveryRatio, 0.4);
    assert.equal(build({ elite: 1, level: 70, skillLevel: 7, potential: 5 }).recoveryRatio, 0.5);
    assert.equal(build({}).recoveryRatio, 0.5);
    assert.equal(build({ potential: 5 }).recoveryRatio, 0.6);
    assert.deepEqual(build({}).skill.sp.recovery, { type: "HIT", amount: 1 });
    assert.equal(build({}).skill.durationTicks, 360);
    assert.equal(build({}).skill.defense, 1.2);
    assert.equal(build({}).skill.resistanceRatio, 0.5);
    assert.throws(() => build({ skillIndex: 1 }), /first skill/);
    assert.throws(() => build({ module: { id: "uniequip_002_branch", level: 3 } }), /unsupported module/);
    assert.equal(createCard(build({})).policy, "UNIQUE");
});

test("Branch S1 scales existing and newly applied resistable durations only while the skill runs", () => {
    const { state, host, config } = setup();
    const old = effects.install(state, host, cold.REFRESH, timed(1000, true));
    const fixed = effects.install(old.state, host, {
        id: "fixture/fixed", group: null, initialize: () => ({}),
    }, timed(1000, false));
    let current = tick(fixed.state, host);
    assert.equal(old.value.get(current).expiration.remaining, 999);
    const ready = activate(current, host);
    assert.notEqual(ready.value, null);
    current = ready.state;
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense * 2.2);

    const provider = effects.forHost(current, host).find(effect => effect.definition.id === "status/resistance");
    assert.equal(provider.componentOf, null);
    assert.equal(provider.resistable, false);
    assert.deepEqual(provider.expiration, { type: "INFINITE" });
    assert.ok(current.lifetime.nodes.get(effects.ref(provider)).dependencies.includes(ready.value));

    const late = effects.install(current, host, stun, timed(1000, true));
    current = tick(late.state, host);
    assert.equal(old.value.get(current).expiration.remaining, 997);
    assert.equal(late.value.get(current).expiration.remaining, 998);
    assert.equal(fixed.value.get(current).expiration.remaining, 998);
    for (let i = 1; i < 360; i++) current = tick(current, host);

    assert.equal(ready.value.get(current), undefined);
    assert.equal(effects.ref(provider).get(current), undefined);
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense);
    assert.equal(old.value.get(current).expiration.remaining, 279);
    assert.equal(late.value.get(current).expiration.remaining, 280);
    current = tick(current, host);
    assert.equal(old.value.get(current).expiration.remaining, 278);
    assert.equal(late.value.get(current).expiration.remaining, 279);
    assert.equal(fixed.value.get(current).expiration.remaining, 638);
});

test("Branch's first aid heals on skill end using current max HP, only once and after unlock", () => {
    for (const overrides of [{}, { potential: 5 }, { elite: 0, level: 1, skillLevel: 1 }]) {
        const { state, host, config } = setup(overrides);
        assert.ok(effects.forHost(state, host).some(effect => effect.definition === healFree));
        const wounded = damage(state, {
            source: null, target: host, parameters: parameters(1000, "TRUE"),
        }).state;
        assert.equal(host.get(wounded).skill.sp.value, config.skill.sp.initial + 1);
        const activated = activate(wounded, host);
        assert.notEqual(activated.value, null);
        let current = activated.state;
        current = update(current, host, vitality.setMaxHpContribution({
            id: "test/max-hp", group: null, value: [modifier({ addition: 1000 })],
        }));
        const owner = host.get(current);
        const maxHp = vitality.resolveMaxHp(owner.definition.vitality, owner.vitality);
        // Ensure the end heal isn't capped: leave exactly 1 HP while the skill is active.
        current = damage(current, {
            source: null, target: host, parameters: parameters(owner.vitality.health.hp - 1, "TRUE"),
        }).state;
        near(host.get(current).vitality.health.hp, 1);
        current = skills.advance({ ...current, tick: config.skill.durationTicks - 1 }, host);
        near(host.get(current).vitality.health.hp, 1);
        current = skills.advance({ ...current, tick: config.skill.durationTicks }, host);
        const expected = 1 + maxHp * (config.recoveryRatio ?? 0);
        near(host.get(current).vitality.health.hp, expected);
        current = skills.advance({ ...current, tick: config.skill.durationTicks + 1 }, host);
        near(host.get(current).vitality.health.hp, expected);
    }
});

test("Branch S1 preserves the ordinary melee execution and its authored release", () => {
    const { state, host, config } = setup();
    const enemy = spawn(state, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [0.9, 0.5]);
    let current = acquire(enemy.state, host, enemy.ref);
    const attack = actions.ref(host.get(current).action.actions.get("normal-attack"));
    const started = actions.start(current, attack);
    assert.notEqual(started.value, null);
    current = started.state;
    const activated = activate(current, host);
    assert.notEqual(activated.value, null);
    current = activated.state;
    assert.equal(started.value.get(current).lifecycle, "ACTIVE");
    for (let tick = 0; tick <= 22; tick++) current = actions.advance({ ...current, tick }, started.value);
    near(enemy.ref.get(current).vitality.health.hp, 10000);
    current = actions.advance({ ...current, tick: 23 }, started.value);
    near(enemy.ref.get(current).vitality.health.hp, 10000 - config.attributes.attack);
});
