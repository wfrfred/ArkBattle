// Contract: [塞雷娅](../../../../../../../docs/content/operators/defender/guardian/saria.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../../dist/core/effect/index.js";
import { disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolve } from "../../../../../dist/content/operators/defender/guardian/saria/parameters.js";
import * as saria from "../../../../../dist/content/operators/defender/guardian/saria/unit.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";
import { definition as skillDefinition } from "../../../../helpers/skill.js";
import { tables } from "../../../../helpers/tables.js";

function parameters(skillIndex, module = null) {
    return resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
}

test("Saria's powered suit waits a full interval and caps both attributes at five stacks", () => {
    const host = deployOperator(
        saria,
        parameters(0, { id: "uniequip_003_demkni", level: 3 }),
        [2, 1],
    );
    const attack = resolveAttack(host.state, host.ref.get(host.state));
    const defense = resolveDefense(host.state, host.ref.get(host.state));
    let state = advanceTo(host.state, 539);
    near(resolveAttack(state, host.ref.get(state)), attack);
    state = advanceTo(state, 540);
    near(resolveAttack(state, host.ref.get(state)), attack * 1.07);
    state = advanceTo(state, 3240);
    near(resolveAttack(state, host.ref.get(state)), attack * 1.35);
    near(resolveDefense(state, host.ref.get(state)), defense * 1.3);
});

test("Saria S2 locks all wounded allies and grants SP on release even for an overflowing Rhine heal", () => {
    const host = deployOperator(
        saria,
        parameters(1, { id: "uniequip_002_demkni", level: 3 }),
        [2, 1],
    );
    const rhine = placeOperator(host.state, saria.create(parameters(0)), [1, 1]);
    const skill = skillDefinition();
    const ally = {
        side: { value: "ALLY" },
        skill: { definition: { ...skill, sp: { ...skill.sp, initial: 0, cost: attribute(5, 1) } } },
    };
    const other = target(rhine.state, [3, 1], ally);
    const late = target(other.state, [2, 2], ally);
    let state = skills.modify(late.state, host.ref, 7, false).state;
    state = advanceTo(state, 2);
    assert.equal(host.ref.get(state).skill.sp.value, 7);
    const adjust = (current, ref, delta) =>
        applyAdjustment(current, { source: null, killer: null, target: ref, delta }).state;
    for (const ref of [rhine.ref, host.ref, other.ref]) {
        state = adjust(state, ref, -300);
    }
    state = advanceUntil(state, (current) => host.ref.get(current).skill.activation !== null, 2);
    state = adjust(state, rhine.ref, 300);
    state = adjust(state, late.ref, -300);
    const beforeRelease = advanceTo(state, state.tick + 13);
    assert.equal(rhine.ref.get(beforeRelease).skill.sp.value, 0);
    assert.equal(other.ref.get(beforeRelease).skill.sp.value, 0);
    state = step(beforeRelease, []);
    const heals = state.events.filter((event) => event.type === "HEAL");
    assert.deepEqual(
        new Map(heals.map((event) => [event.target, event.amount])),
        new Map([
            [host.ref, 300],
            [rhine.ref, 0],
            [other.ref, 300],
        ]),
    );
    assert.equal(rhine.ref.get(state).skill.sp.value, 3);
    assert.equal(other.ref.get(state).skill.sp.value, 2);
    assert.equal(late.ref.get(state).skill.sp.value, 0);
});

test("Calcification amplifies Arts DoT independently of the disarmable healing action", () => {
    const host = deployOperator(saria, parameters(2), [2, 1]);
    const enemy = target(host.state, [4, 1], { layer: { type: "AIR" } });
    let state = applyAdjustment(enemy.state, {
        source: null,
        target: host.ref,
        killer: null,
        delta: -1200,
    }).state;
    state = chargeAndRequest(state, host.ref, 80);
    state = install(state, host.ref, disarm, {
        source: enemy.ref,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: duration(60),
        enabled: true,
    }).state;
    state = advanceTo(state, 50);
    assert.equal(
        host.ref.get(state).vitality.health.hp,
        host.ref.get(host.state).vitality.health.hp - 1200,
    );
    for (const [type, amount] of [
        ["ARTS", 155],
        ["ELEMENTAL", 100],
    ]) {
        const request = damage.createRequest({
            source: null,
            attackHit: null,
            target: enemy.ref,
            attackType: "BUFF",
            applyWay: "NONE",
            parameters: { type, attack: { power: 100 } },
        });
        const result = damage.deal(state, request);
        near(result.value.received.amount, amount);
    }
    state = advanceUntil(state, (current) => current.events.some((e) => e.type === "HEAL"), 35);
    const first = state.tick;
    state = advanceUntil(state, (current) => current.events.some((e) => e.type === "HEAL"), 35);
    assert.equal(state.tick - first, 30);
});
