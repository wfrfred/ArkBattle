// Contract: [护佑者](../../../../../../../docs/content/operators/supporter/abjurer/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create as createSilence } from "../../../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/unit.js";
import { resolve as resolveSilence } from "../../../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import {
    placeOperator,
    target,
    advanceUntil,
    advanceTo,
    chargeAndRequest,
    near,
} from "../../../../helpers/scenario.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = {
    elite: 2,
    level: 70,
    potential: 1,
    trust: 100,
    skillIndex: 0,
    skillLevel: 10,
    module: null,
};
const moduleX = { id: "uniequip_002_quercu", level: 3 };
function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}
function friend(
    state,
    position,
    { maxHp = 1000, taunt = 0, category = "DEFAULT", layer = "GROUND" } = {},
) {
    return spawn(
        state,
        {
            id: "ally",
            hooks: Hooks.empty(),
            side: { value: "ALLY" },
            profession: { base: "GUARD", sub: "FIGHTER", extra: [] },
            tags: { groups: [], filters: [] },
            targetable: {
                category,
                hatred: "CREATION_ORDER",
                taunt: attribute(taunt, -2, 2),
                restrictions: [],
            },
            ...(layer === null ? {} : { layer: { type: layer } }),
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
            vitality: vitality(maxHp),
            skill: {
                definition: {
                    id: "test",
                    sp: {
                        initial: 0,
                        capacity: 10,
                        recovery: { type: "ACTION", amount: 1 },
                        recoverySpeed: attribute(0),
                        recoveryMultiplier: attribute(1),
                    },
                    initialize: (state) => ({ state, value: {} }),
                    activation: null,
                },
            },
        },
        position,
    );
}
function hurt(state, target, power, type = "TRUE") {
    return damage(state, {
        attackHit: null,
        source: null,
        target,
        applyWay: "MELEE",
        parameters: damageParameters(power, type),
    }).state;
}

test("Quercus S1 heals by trait multiplier and supports manual STOP", () => {
    const host = setup({ module: moduleX });
    const ally = friend(host.state, [3, 1]);
    const enemy = target(ally.state, [4, 1]);
    let state = hurt(enemy.state, ally.ref, 900);
    state = advanceUntil(state, (s) => s.events.some((e) => e.type === "DAMAGE"), 100);
    assert.equal(ally.ref.get(state).vitality.health.hp, 100);
    const enemyHp = enemy.ref.get(state).vitality.health.hp;
    state = modify(state, host.ref, 40, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = advanceUntil(state, (s) => s.events.some((e) => e.type === "HEAL"), 100);
    const result = state.events.find((e) => e.type === "HEAL");
    assert.equal(result.targetUnitId, ally.ref.id);
    assert.equal(enemy.ref.get(state).vitality.health.hp, enemyHp);
    near(result.amount, host.parameters.attributes.attack * 1.4);
    state = step(state, [{ type: "SKILL", operation: "STOP", ref: host.ref }]);
    assert.equal(host.ref.get(state).skill.activation, null);
});

test("BLS-Y fires at two enemies then heals two lowest HP ratios at the original scale", () => {
    const p = resolveSilence(
        { ...base, skillIndex: 0, level: 90, module: { id: "uniequip_003_slent2", level: 1 } },
        tables,
    );
    const host = placeOperator(battle(), createSilence(p), [2, 1]);
    const ground = target(host.state, [3, 1]);
    const air = target(ground.state, [4, 1], { layer: { type: "AIR" } });
    const extra = target(air.state, [3, 2]);
    const after = advanceTo(extra.state, 32);
    const enemyHp = [ground, air, extra]
        .map((t) => t.ref.get(after).vitality.health.hp)
        .sort((a, b) => a - b);
    assert.deepEqual(enemyHp, [10000 - p.attributes.attack, 10000 - p.attributes.attack, 10000]);
    const a = friend(after, [3, 1], { maxHp: 3000 });
    const b = friend(a.state, [3, 2], { maxHp: 2000 });
    const c = friend(b.state, [4, 1]);
    const injured = hurt(hurt(hurt(c.state, a.ref, 1500), b.ref, 900), c.ref, 300);
    const active = chargeAndRequest(injured, host.ref, 30);
    const healed = advanceTo(active, active.tick + 32);
    for (const [unit, initial] of [
        [a, 1500],
        [b, 1100],
    ])
        near(unit.ref.get(healed).vitality.health.hp, initial + p.attributes.attack * 1.8 * 0.75);
    near(c.ref.get(healed).vitality.health.hp, 700);
});
