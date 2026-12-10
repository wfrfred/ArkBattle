// Contract: [common Content recipes](../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMeleeAttack } from "../../../dist/content/operators/common/attack.js";
import { step } from "../../../dist/core/battle/index.js";
import { sourceFormula } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { Hooks } from "../../../dist/core/hook.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { calculateOffset } from "../../../dist/core/battle/blocking/index.js";
import { setAttackContribution, setHitRateContribution, removeHitRateContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { setTiles, setForwardExtendContribution } from "../../../dist/core/unit/capability/range/index.js";
import { update, remove } from "../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { battle } from "../../helpers/battle.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import { placeOperator, target, advanceTo } from "../../helpers/scenario.js";

function fixture(damageType) {
    const requests = [];
    const action = createMeleeAttack({
        id: "normal-attack", damageType,
        timing: { type: "FIXED", durationTicks: 4, triggers: [{ type: "RELEASE", offsetTicks: 2 }] },
    });
    const source = placeOperator(battle([], { siteCondition: normalSite }), {
        id: "attacker", hooks: Hooks.empty().set(sourceFormula, {
            id: "test/request", priority: 0,
            invoke(state, { request }, value) {
                requests.push(request);
                return { state, value };
            },
        }),
        side: { value: "ALLY" }, presence: {}, vitality: vitality(),
        offense: { attack: attribute(40) }, layer: { type: "GROUND" },
        occupancy: { slot: "OCCUPANT" }, facing: { restrictions: [] },
        blocker: { capacity: 1, rule: blocker.ground, restrictions: [], calculateOffset },
        range: { tiles: [[1, 0]] },
        action: actionCapability(action),
    }, [0, 0]);
    const enemy = target(source.state, [1, 0], {
        vitality: vitality(100, { defense: attribute(10), resistance: attribute(50, 0, 100) }),
    });
    const fallback = target(enemy.state, [2, 0]);
    return { state: fallback.state, source: source.ref, enemy: enemy.ref, fallback: fallback.ref, requests };
}

test("ordinary melee selection consumes effective forward range without changing target eligibility", () => {
    const { state: initial, source, enemy, fallback } = fixture("PHYSICAL");
    const base = update(initial, source, setTiles([[0, 0]]));
    const device = target(base, [1, 0], {
        targetable: { category: "DEVICE", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] },
    });
    let state = step(device.state, []);
    assert.equal(source.get(state).action.actions.get("normal-attack").execution, null);
    state = update(state, source, setForwardExtendContribution({
        id: "test/forward", group: null, value: [modifier({ addition: 1 })],
    }));
    state = advanceTo(state, 4);
    assert.equal(enemy.get(state).vitality.health.hp, 70);
    assert.equal(device.ref.get(state).vitality.health.hp, 10000);
    assert.equal(fallback.get(state).vitality.health.hp, 10000);
});

test("single melee output keeps its locked receiver but reads current ATK, and does not replace an unavailable receiver", () => {
    const { state: initial, source, enemy, fallback } = fixture("PHYSICAL");
    let state = step(initial, []);
    state = update(state, source, setTiles([[2, 0]]));
    state = update(state, source, setAttackContribution({
        id: "test/attack", group: null, value: [modifier({ addition: 20 })],
    }));
    const locked = advanceTo(state, 3);
    assert.equal(enemy.get(locked).vitality.health.hp, 50);
    assert.equal(fallback.get(locked).vitality.health.hp, 10000);

    const unavailable = advanceTo(remove(state, enemy, { reason: "DEATH", killer: null }), 3);
    assert.equal(fallback.get(unavailable).vitality.health.hp, 10000);
});

test("single melee attack forwards the matching hit sample and TRUE uses an explicit HIT without physical or arts sampling", () => {
    for (const { damageType, missed, expectedHit, expectedHp } of [
        { damageType: "PHYSICAL", missed: ["PHYSICAL"], expectedHit: "HIT_FAILED", expectedHp: 100 },
        { damageType: "PHYSICAL", missed: ["ARTS"], expectedHit: "HIT", expectedHp: 70 },
        { damageType: "ARTS", missed: ["ARTS"], expectedHit: "HIT_FAILED", expectedHp: 100 },
        { damageType: "ARTS", missed: ["PHYSICAL"], expectedHit: "HIT", expectedHp: 80 },
        { damageType: "TRUE", missed: ["PHYSICAL", "ARTS"], expectedHit: "HIT", expectedHp: 60 },
    ]) {
        const { state: initial, source, enemy, requests } = fixture(damageType);
        let state = initial;
        for (const type of missed) {
            state = update(state, source, setHitRateContribution(type, {
                id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
            }));
        }
        state = step(state, []);
        for (const type of missed) {
            state = update(state, source, removeHitRateContribution(type, "test/miss"));
        }
        state = advanceTo(state, 3);
        assert.equal(enemy.get(state).vitality.health.hp, expectedHp, damageType);
        assert.equal(requests.length, 1);
        assert.equal(requests[0].attackHit, expectedHit, damageType);
        assert.equal(requests[0].parameters.type, damageType);
        assert.equal(requests[0].applyWay, "MELEE");
        if (damageType === "TRUE") assert.equal(state.execution.rngState, initial.execution.rngState);
    }
});
