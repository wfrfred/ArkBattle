// Contract: [Content](../../../../../docs/architecture/content.md), [Vitality](../../../../../docs/architecture/vitality.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { attribute } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ghost", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≈ ${expected}`);
function setup(overrides = {}) {
    const p = build(overrides);
    const host = spawn(fixtureBattle(), create(p), [3, 0], {
        occupancy: { tile: [3, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    return { ...host, p };
}
function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null).state;
}

test("Specter resolves talent growth, potential, both skills and X talent", () => {
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).maxHpBonus, 0);
    assert.throws(() => build({ elite: 0, level: 45, skillLevel: 4 }), /locked/);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).recoveryRatio, 0);
    assert.equal(build({ potential: 5 }).maxHpBonus, 0.12);
    assert.equal(build({ potential: 5 }).recoveryRatio, 0.025);
    for (const [level, scale] of [[1, 1], [2, 1.03], [3, 1.05]]) {
        const p = build({ module: { ...moduleX, level } });
        assert.equal(p.abyssalDamageScale, scale);
        assert.equal(p.blockedAttackScale, 1.1);
    }
    assert.equal(build({ skillIndex: 0 }).skill.attack, 1);
    assert.throws(() => build({ module: moduleX, trust: 99 }), /trust/);
});

test("Specter S2 keeps HP above zero across repeated lethal damage/LOSS, then stuns and permits death", () => {
    const { state: initial, ref: host, p } = setup();
    const hp = p.attributes.maxHp * 1.1;
    near(host.get(initial).vitality.health.hp, hp);
    let state = activate(initial, host);
    near(resolveAttack(state, host.get(state)), p.attributes.attack * 2.6);
    const hit = nature => damage(state, { source: null, target: host, nature, parameters: parameters(hp * 3, "TRUE") }).state;
    state = hit("DAMAGE");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = hit("LOSS");
    assert.equal(host.get(state).vitality.health.hp, 1);
    state = vitality.advance(state, host);
    near(host.get(state).vitality.health.hp, 1 + hp * 0.02 / 30);
    state = skills.advance({ ...state, tick: p.skill.durationTicks }, host);
    near(resolveAttack(state, host.get(state)), p.attributes.attack);
    const stunned = effects.forHost(state, host).find(effect => effect.definition === stun);
    assert.equal(stunned.resistable, true);
    assert.deepEqual(stunned.expiration, { type: "DURATION", duration: p.skill.stunTicks, remaining: p.skill.stunTicks, rate: [] });
    state = hit("DAMAGE");
    assert.equal(host.get(state), undefined);
});

test("Specter X blocked multiplier applies per target and abyssal aura applies to late allies until departure", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0, module: moduleX });
    const enemy = spawn(initial, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [3.5, 0]);
    const other = spawn(enemy.state, unit(2, { hp: 10000 }).definition, [4, 0]);
    const ally = spawn(other.state, unit(3, {
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "DREADNOUGHT", extraProfessions: [], groupTags: ["abyssal"] },
        offense: { attack: attribute(100) },
    }).definition, [5, 0]);
    let state = blocking.acquire(ally.state, host, enemy.ref);
    const hit = (source, target, nature = "DAMAGE") => damage(state, { source, target, nature, parameters: parameters(100, "PHYSICAL") }).state;
    state = hit(host, enemy.ref);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - 115.5);
    state = hit(host, enemy.ref, "LOSS");
    near(enemy.ref.get(state).vitality.health.hp, 10000 - 215.5);
    state = hit(host, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 105);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 210);
    state = hit(ally.ref, other.ref, "LOSS");
    near(other.ref.get(state).vitality.health.hp, 10000 - 310);
    const aura = effects.ref(effects.forHost(state, host).find(effect => effect.definition.id === "specter/abyssal-experience"));
    state = effects.setEnabled(state, aura, false);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 410);
    state = effects.setEnabled(state, aura, true);
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 515);
    state = remove(state, host, { reason: "RETREAT" });
    state = hit(ally.ref, other.ref);
    near(other.ref.get(state).vitality.health.hp, 10000 - 615);
});
