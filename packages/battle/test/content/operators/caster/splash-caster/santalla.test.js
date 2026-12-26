// Contract: [Santalla](../../../../../../../docs/content/operators/caster/splash-caster/santalla.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import {
    isCold,
    isFrozen,
    resolveResistance,
    stun,
} from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { resolve } from "../../../../../dist/content/operators/caster/splash-caster/santalla/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/splash-caster/santalla/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const config = {
    elite: 2,
    level: 80,
    potential: 5,
    trust: 200,
    skillIndex: 1,
    skillLevel: 10,
    module: null,
};

test("Santalla's Y talent grants attack and resistance together after the deployment delay", () => {
    const p = resolve(
        { ...config, skillIndex: 0, module: { id: "uniequip_002_sntlla", level: 3 } },
        tables,
    );
    const caster = placeOperator(battle(), create(p), [2, 1]);
    const before = advanceTo(caster.state, 450);
    near(offense.resolveAttack(before, caster.ref.get(before)), p.attributes.attack);
    assert.equal(resolveResistance(before, caster.ref, stun).ordinary, null);
    const after = advanceTo(before, 451);
    near(offense.resolveAttack(after, caster.ref.get(after)), p.attributes.attack * 1.23);
    assert.equal(resolveResistance(after, caster.ref, stun).ordinary, 0.5);
});

function cast(row) {
    const p = resolve(config, tables);
    const caster = placeOperator(battle([], { columns: 1 }), create(p), [0, row]);
    return {
        ref: caster.ref,
        state: chargeAndRequest(caster.state, caster.ref, p.skill.sp.cost.default),
        power: p.attributes.attack * p.skill.scale,
    };
}

test("Empty-field ice rotates left, right, center and a missing edge strip consumes its own attempt", () => {
    const { state } = cast(1);
    const last = (battle) => projectiles.all(battle).toArray().at(-1)?.position;
    assert.deepEqual(
        [1, 16, 31].map((tick) => last(advanceTo(state, tick))),
        [
            [0, 2],
            [0, 0],
            [0, 1],
        ],
    );
    const edge = cast(2);
    assert.equal(last(advanceTo(edge.state, 1)), undefined);
    assert.deepEqual(last(advanceTo(edge.state, 2)), [0, 1]);
});

test("Ice selects at stop and the second Cold lowers resistance before that impact", () => {
    const caster = cast(1);
    const enemy = target(advanceTo(caster.state, 18), [0, 1], {
        layer: { type: "AIR" },
        vitality: vitality(10000, { resistance: attribute(40, 0, 100) }),
    });
    const first = advanceTo(enemy.state, 19);
    assert.ok(isCold(first, enemy.ref));
    near(first.events.find((e) => e.type === "DAMAGE").amount, caster.power * 0.6);
    const second = advanceTo(first, 34);
    assert.ok(isFrozen(second, enemy.ref));
    near(second.events.find((e) => e.type === "DAMAGE").amount, caster.power * 0.75);
});

test("Each ice shard keeps one launch hit sample for all recipients and survives withdrawal", () => {
    const caster = cast(1);
    const miss = update(
        caster.state,
        caster.ref,
        offense.setHitRateContribution("ARTS", {
            id: "test/miss",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    const next = update(
        advanceTo(miss, 1),
        caster.ref,
        offense.removeHitRateContribution("ARTS", "test/miss"),
    );
    const withdrawn = remove(advanceTo(next, 16), caster.ref, { reason: "RETREAT" });
    const a = target(withdrawn, [0, 1]);
    const b = target(a.state, [0, 1]);
    const first = advanceTo(b.state, 19);
    const second = advanceTo(first, 34);
    for (const { ref } of [a, b]) {
        assert.ok(isCold(first, ref));
        near(ref.get(first).vitality.health.hp, 10000);
        near(ref.get(second).vitality.health.hp, 10000 - caster.power);
    }
});
