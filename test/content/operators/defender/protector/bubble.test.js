// Contract: [Bubble](../../../../../docs/content/operators/defender/protector/bubble.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bubble/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/bubble/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { target, near, advanceTo, chargeAndActivate } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_bubble", level: 3 };
function setup(overrides = {}) {
    const config = resolve({ ...profile, ...overrides }, tables);
    const actor = spawn(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const receiver = target(actor.state, [0.9, 0.5], {
        vitality: vitality(10000, { defense: attribute(100) }),
        offense: { attack: attribute(500) },
        blockable: { volume: 1, restrictions: [] },
    });
    return { state: receiver.state, host: actor.ref, enemy: receiver.ref, config };
}
function activate(state, host) {
    return chargeAndActivate(state, host, 100).state;
}
function incoming(state, host, source) {
    return damage(state, { source, target: host, parameters: parameters(100, "TRUE") });
}

test("Bubble talent attack reduction scales with elite and X upgrades", () => {
    const build = overrides => resolve({ ...profile, ...overrides }, tables);
    assert.equal(build({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }).talent, null);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.attackReduction, -0.05);
    assert.equal(build({}).talent.attackReduction, -0.08);
    for (const [level, reduction] of [[1, -0.08], [2, -0.10], [3, -0.12]]) {
        const p = build({ module: { ...moduleX, level } });
        assert.equal(p.talent.attackReduction, reduction);
    }
});

test("Bubble S2 disarms, raises taunt and reflects even a blocked hit using live defense", () => {
    const { state: initial, host, enemy, config } = setup({ module: moduleX });
    let state = blocking.acquire(initial, host, enemy);
    const attack = actions.ref(host.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    state = activate(started.state, host);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    assert.equal(resolveTaunt(state, host.get(state)), 1);
    const defense = resolveDefense(state, host.get(state));
    near(defense, config.attributes.defense * 2.4);
    const hp = host.get(state).vitality.health.hp;
    state = effects.install(state, host, blockOnce(100), effectInitial).state;
    const outcome = incoming(state, host, enemy);
    assert.equal(outcome.value.type, "CANCELLED");
    state = outcome.state;
    assert.equal(host.get(state).vitality.health.hp, hp);
    near(enemy.get(state).vitality.health.hp, 10000 - (defense * 0.5 - 100));
    near(resolveAttack(state, enemy.get(state)), 440);
    state = advanceTo(state, config.skill.durationTicks + 1);
    assert.equal(resolveTaunt(state, host.get(state)), 0);
    near(resolveDefense(state, host.get(state)), config.attributes.defense * 1.2);
    const enemyHp = enemy.get(state).vitality.health.hp;
    state = incoming(state, host, enemy).state;
    near(enemy.get(state).vitality.health.hp, enemyHp);
});

test("Bubble's talent revalidates targetability but S2 reflects directly at invisible damage sources", () => {
    const { state: initial, host, enemy } = setup();
    let state = activate(initial, host);
    state = effects.install(state, enemy, invisible, effectInitial).state;
    const defense = resolveDefense(state, host.get(state));
    state = incoming(state, host, enemy).state;
    near(resolveAttack(state, enemy.get(state)), 500);
    near(enemy.get(state).vitality.health.hp, 10000 - (defense * 0.5 - 100));
});

test("Bubble does not reflect allied damage or recurse into a source-free enemy retaliation", () => {
    const { state: initial, host, enemy } = setup();
    const ally = target(initial, [2.5, 0.5], { side: { value: "ALLY" } });
    let state = activate(ally.state, host);
    state = incoming(state, host, ally.ref).state;
    assert.equal(ally.ref.get(state).vitality.health.hp, 10000);
    assert.equal(resolveAttack(state, ally.ref.get(state)), 10);

    // enemy_izdoc_damage is a real retaliation template with hasSource=false.
    state = update(state, enemy, setHook(receiving, {
        id: "source-free-reflection", priority: 0,
        invoke(battle, context, pending) {
            const source = context.request.source;
            return {
                state: source === null ? battle : damage(battle, {
                    source: null, target: source, parameters: parameters(20, "TRUE"),
                }).state,
                value: pending,
            };
        },
    }));
    state = update(state, host, setHook(sourceFormula, {
        id: "source-formula-not-for-damage-via-attr", priority: 0,
        invoke(battle, _context, value) {
            return { state: battle, value: { ...value, attack: { ...value.attack, multiplier: 0 } } };
        },
    }));
    const hp = host.get(state).vitality.health.hp;
    const defense = resolveDefense(state, host.get(state));
    state = incoming(state, host, enemy).state;
    near(enemy.get(state).vitality.health.hp, 10000 - (defense * 0.5 - 100));
    near(host.get(state).vitality.health.hp, hp - 120);
});

test("Bubble's repeated debuff is non-stacking, survives retreat and expires from the last hit", () => {
    const { state: initial, host, enemy } = setup({ skillIndex: 0 });
    let state = incoming(initial, host, enemy).state;
    state = incoming(advanceTo(state, 80), host, enemy).state;
    near(resolveAttack(state, enemy.get(state)), 460);
    state = remove(state, host, { reason: "RETREAT" });
    state = advanceTo(state, 150);
    near(resolveAttack(state, enemy.get(state)), 460);
    state = advanceTo(state, 230);
    near(resolveAttack(state, enemy.get(state)), 460);
    state = advanceTo(state, 231);
    near(resolveAttack(state, enemy.get(state)), 500);
});
