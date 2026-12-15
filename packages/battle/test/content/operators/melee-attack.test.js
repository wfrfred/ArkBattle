// Contract: [common Content recipes](../../../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMeleeAttack } from "../../../dist/content/operators/common/attack.js";
import { createGroupAttack } from "../../../dist/content/operators/common/group-attack.js";
import { hatred } from "../../../dist/content/common/targeting.js";
import { step } from "../../../dist/core/battle/index.js";
import { sourceFormula, targetApplied } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { Hooks } from "../../../dist/core/hook.js";
import { cancelForUnit } from "../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { calculateOffset } from "../../../dist/core/battle/blocking/index.js";
import { setAttackContribution, setHitRateContribution, removeHitRateContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { setTiles, setForwardExtendContribution } from "../../../dist/core/unit/capability/range/index.js";
import { update, remove, setHook } from "../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { battle } from "../../helpers/battle.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import { placeOperator, target, advanceTo } from "../../helpers/scenario.js";

function attacker(action, capacity, hooks) {
    return placeOperator(battle([], { siteCondition: normalSite }), {
        id: "attacker", hooks,
        side: { value: "ALLY" }, presence: {}, vitality: vitality(),
        offense: { attack: attribute(40) }, layer: { type: "GROUND" },
        occupancy: { slot: "OCCUPANT" }, facing: { restrictions: [] },
        blocker: { capacity, rule: blocker.ground, restrictions: [], calculateOffset },
        range: { tiles: [[1, 0]] },
        action: actionCapability(action),
    }, [0, 0]);
}

function fixture(damageType) {
    const requests = [];
    const action = createMeleeAttack({
        id: "normal-attack", damageType,
        timing: { type: "FIXED", durationTicks: 4, triggers: [{ type: "RELEASE", offsetTicks: 2 }] },
    });
    const source = attacker(action, 1, Hooks.empty().set(sourceFormula, {
        id: "test/request", priority: 0,
        invoke(state, { request }, value) {
            requests.push(request);
            return { state, value };
        },
    }));
    const enemy = target(source.state, [1, 0], {
        vitality: vitality(100, { defense: attribute(10), resistance: attribute(50, 0, 100) }),
    });
    return { state: enemy.state, source: source.ref, enemy: enemy.ref, requests };
}

test("ordinary melee selection consumes effective forward range", () => {
    const { state: initial, source, enemy } = fixture("PHYSICAL");
    const base = update(initial, source, setTiles([[0, 0]]));
    let state = advanceTo(base, 3);
    assert.equal(enemy.get(state).vitality.health.hp, 100);
    state = update(state, source, setForwardExtendContribution({
        id: "test/forward", group: null, value: [modifier({ addition: 1 })],
    }));
    state = advanceTo(state, 6);
    assert.equal(enemy.get(state).vitality.health.hp, 70);
});

test("interrupting a group attack on the first hit spares the next target", () => {
    const action = createGroupAttack("normal-attack", {
        type: "SCALED", beginTicks: 0, durationTicks: 10, minScale: 0.1, maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks: 2 }],
    }, hatred);
    const source = attacker(action, 2, Hooks.empty());
    const first = target(source.state, [1, 0]);
    const second = target(first.state, [1, 0]);
    const started = step(second.state, []);
    assert.equal(second.ref.get(advanceTo(started, 3)).vitality.health.hp, 9960);

    const interrupted = update(started, first.ref, setHook(targetApplied, {
        id: "test/interrupt", priority: 0,
        invoke: state => ({ state: cancelForUnit(state, source.ref, "INTERRUPTED"), value: undefined }),
    }));
    const hit = advanceTo(interrupted, 3);
    assert.equal(first.ref.get(hit).vitality.health.hp, 9960);
    assert.equal(second.ref.get(hit).vitality.health.hp, 10000);
});

test("single melee output keeps its locked receiver but reads current ATK, and does not replace an unavailable receiver", () => {
    const { state: initial, source, enemy } = fixture("PHYSICAL");
    const fallback = target(initial, [2, 0]);
    let state = step(fallback.state, []);
    state = update(state, source, setTiles([[2, 0]]));
    state = update(state, source, setAttackContribution({
        id: "test/attack", group: null, value: [modifier({ addition: 20 })],
    }));
    const locked = advanceTo(state, 3);
    assert.equal(enemy.get(locked).vitality.health.hp, 50);
    assert.equal(fallback.ref.get(locked).vitality.health.hp, 10000);

    const unavailable = advanceTo(remove(state, enemy, { reason: "DEATH", killer: null }), 3);
    assert.equal(fallback.ref.get(unavailable).vitality.health.hp, 10000);
});

test("single melee attack forwards the matching hit sample and TRUE uses an explicit HIT without physical or arts sampling", () => {
    for (const { damageType, missed, expectedHit, expectedHp } of [
        { damageType: "PHYSICAL", missed: ["PHYSICAL"], expectedHit: "HIT_FAILED", expectedHp: 100 },
        { damageType: "ARTS", missed: ["ARTS"], expectedHit: "HIT_FAILED", expectedHp: 100 },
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
