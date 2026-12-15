// Contract: [Bubble](../../../../../../../docs/content/operators/defender/protector/bubble.md), [Resource](../../../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bubble/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/protector/bubble/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { target, near, chargeAndActivate } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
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
    return damage(state, { attackHit: null, source, target: host, parameters: parameters(100, "TRUE") });
}

test("Bubble's spike shield reduces an eligible source's attack even on a blocked hit", () => {
    const { state: initial, host, enemy } = setup({ skillIndex: 0 });
    let state = effects.install(initial, host, blockOnce(100), effectInitial).state;
    const hp = host.get(state).vitality.health.hp;
    const outcome = incoming(state, host, enemy);
    assert.equal(outcome.value.type, "CANCELLED");
    state = outcome.state;
    assert.equal(host.get(state).vitality.health.hp, hp);
    near(resolveAttack(state, enemy.get(state)), 460);
});

test("Bubble S2 directly reflects current DEF damage at an otherwise unselectable enemy", () => {
    const { state: initial, host, enemy } = setup();
    let state = activate(initial, host);
    state = effects.install(state, enemy, invisible, effectInitial).state;
    state = update(state, host, setHook(sourceFormula, {
        id: "source-formula-not-for-damage-via-attr", priority: 0,
        invoke(battle, _context, value) {
            return { state: battle, value: { ...value, attack: { ...value.attack, multiplier: 0 } } };
        },
    }));
    const defense = resolveDefense(state, host.get(state));
    state = incoming(state, host, enemy).state;
    near(resolveAttack(state, enemy.get(state)), 500);
    near(enemy.get(state).vitality.health.hp, 10000 - (defense * 0.5 - 100));
});
