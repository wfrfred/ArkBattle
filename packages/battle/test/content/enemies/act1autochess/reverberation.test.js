// Contract: [reverberation](../../../../../../docs/content/enemies/act1autochess/reverberation.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../dist/content/operators/defender/protector/bubble/parameters.js";
import { create } from "../../../../dist/content/operators/defender/protector/bubble/unit.js";
import { tables } from "../../../helpers/tables.js";
import { spawn } from "../../../helpers/unit.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../dist/core/unit/capability/skill/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, chargeAndActivate, target } from "../../../helpers/scenario.js";

const id = "enemy_9023_acdums";
const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };

function hit(state, receiver, attackHit) {
    return deal(state, createRequest({
        source: null, target: receiver, attackHit, applyWay: "RANGED",
        parameters: { type: "TRUE", attack: { power: 500 } },
    }));
}

function switchMode(state, host) {
    for (let i = 0; i < 10; i++) state = hit(state, host, "HIT_FAILED").state;
    return state;
}

test("an admitted hit retains the damage sample, spends one HP and emits Arts and Necrosis", () => {
    const air = target(battle(), [2, 1], { ...ally, layer: { type: "AIR" } });
    const echo = spawnEnemy(air.state, id, "WALK");
    const { state, value } = hit(echo.state, echo.ref, "HIT");
    assert.equal(value.received.amount, 500);
    assert.equal(echo.ref.get(state).vitality.health.hp, 9);
    assert.equal(echo.ref.get(state).skill.sp.value, 1);
    assert.equal(air.ref.get(state).vitality.health.hp, 9980);
    assert.equal(air.ref.get(state).elemental.ep.NECROSIS, 980);
});

test("Bubble reflects each retaliation once and the next hit can trigger another", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null,
    }, tables);
    const bubble = spawn(battle(), create(parameters), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const echo = spawnEnemy(chargeAndActivate(bubble.state, bubble.ref, 100).state, id, "WALK");
    const first = hit(echo.state, echo.ref, "HIT").state;
    const second = hit(first, echo.ref, "HIT").state;
    assert.equal(echo.ref.get(second).vitality.health.hp, 6);
});

test("cancelled samples advance both ten-hit cycles without paying HP or charging SP", () => {
    const echo = spawnEnemy(battle(), id, "WALK");
    const changed = switchMode(echo.state, echo.ref);
    assert.equal(echo.ref.get(changed).vitality.health.hp, 10);
    assert.equal(echo.ref.get(changed).skill.sp.value, 0);
    assert.equal(resolveAttack(changed, echo.ref.get(changed)), 300);
    const reset = switchMode(changed, echo.ref);
    assert.equal(resolveAttack(reset, echo.ref.get(reset)), 200);
});

test("only a guard with two available slots receives the echo's melee attack", () => {
    for (const capacity of [1, 2]) {
        const guard = target(battle(), [1, 1], {
            ...ally, blocker: { calculateOffset, capacity, rule: blocker.ground, restrictions: [] },
        });
        const echo = spawnEnemy(guard.state, id, "WALK", { destination: null });
        const after = advanceTo(echo.state, 15);
        assert.equal(guard.ref.get(after).vitality.health.hp, capacity === 1 ? 10000 : 9800);
    }
});

test("an ensemble clears a stunned peer's partial SP even though it cannot perform", () => {
    const a = spawnEnemy(battle(), id, "WALK", { destination: null });
    const b = spawnEnemy(a.state, id, "WALK", { destination: null });
    const listener = target(b.state, [1, 1], ally);
    const stopped = install(listener.state, b.ref, stun, effectInitial).state;
    const charged = modify(modify(stopped, a.ref, 12, true).state, b.ref, 4, true).state;
    const after = advanceTo(charged, 32);
    assert.equal(listener.ref.get(after).vitality.health.hp, 9800);
    assert.equal(b.ref.get(after).skill.sp.value, 0);
});

test("simultaneous full SP yields one ensemble with distinct radii and Necrosis by mode", () => {
    const a = spawnEnemy(battle(), id, "WALK", { destination: null });
    const b = spawnEnemy(a.state, id, "WALK", { destination: null });
    const near = target(switchMode(b.state, b.ref), [1, 1], ally);
    const far = target(near.state, [2.3, 1], ally);
    const charged = modify(modify(far.state, a.ref, 12, true).state, b.ref, 12, true).state;
    const before = advanceTo(charged, 29);
    assert.equal(near.ref.get(before).vitality.health.hp, 10000);
    const after = advanceTo(before, 32);
    assert.equal(near.ref.get(after).vitality.health.hp, 9500);
    assert.equal(near.ref.get(after).elemental.ep.NECROSIS, 790);
    assert.equal(far.ref.get(after).vitality.health.hp, 9700);
    assert.equal(far.ref.get(after).elemental.ep.NECROSIS, 850);
    for (const host of [a.ref, b.ref]) assert.equal(host.get(after).skill.sp.value, 0);
});
