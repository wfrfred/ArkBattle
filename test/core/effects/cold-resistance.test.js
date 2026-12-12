// Contract: [Effect](../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { effectInitial } from "../../helpers/effect.js";
import { actionCapability } from "../../helpers/actions.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import {
    coldForEnemy, coldForAlly, frozenForEnemy, frozenForAlly, frozenHolder, frozenDefinitions,
    applyColdForEnemy, applyColdForAlly, isFrozen, resistance, abnormalResistance, resolveResistance, coldImmunity,
} from "../../../dist/core/effects/abnormal/index.js";

function fixture(action) {
    const { state, ref: host } = spawn(battle(), {
        id: "controlled", hooks: Hooks.empty(),
        ...(action ? { action: actionCapability(action) } : {}),
    }, [1, 1]);
    return { state, host };
}

function advance(state) {
    return effects.advance({ ...state, tick: state.tick + 1 });
}

function instances(state, host, definition) {
    return effects.forHost(state, host).filter(effect => effect.definition === definition).toArray();
}

function resistances(state, host) {
    for (const provider of [
        resistance(0.5),
        abnormalResistance([coldForEnemy, coldForAlly], 0.5),
        abnormalResistance(frozenDefinitions, 0.75),
    ]) {
        state = effects.install(state, host, provider, effectInitial).state;
    }
    return state;
}

test("paired Cold clocks use Cold resistance and each sustains its own Frozen Holder", () => {
    const { state, host } = fixture();
    let current = resistances(state, host);
    current = applyColdForEnemy(current, host, null, 8);
    current = applyColdForEnemy(current, host, null, 12);
    assert.equal(instances(current, host, coldForEnemy).length, 2);
    const holders = instances(current, host, frozenHolder).map(effects.ref);
    assert.equal(holders.length, 2);
    assert.equal(instances(current, host, frozenForEnemy).length, 0);
    for (const ref of holders) {
        const holder = ref.get(current);
        assert.equal(holder.expiration.type, "INFINITE");
        assert.equal(holder.resistable, true);
    }
    assert.equal(resolveResistance(current, host, frozenHolder).abnormal, 0.75);
    current = effects.install(current, host, coldImmunity, effectInitial).state;
    current = advance(current);
    assert.deepEqual(instances(current, host, coldForEnemy).map(effect => effect.expiration.remaining), [4, 8]);
    assert.ok(holders.every(ref => ref.get(current)?.lifecycle === "ACTIVE"));
    current = advance(current);
    assert.equal(instances(current, host, coldForEnemy).length, 1);
    assert.equal(holders.filter(ref => ref.get(current)).length, 1);
    assert.equal(isFrozen(current, host), true);
    current = advance(current);
    assert.equal(instances(current, host, coldForEnemy).length, 0);
    assert.equal(instances(current, host, frozenHolder).length, 0);
    assert.equal(isFrozen(current, host), false);
});

test("direct enemy Freeze uses Frozen resistance on its own clock", () => {
    const { state, host } = fixture();
    const direct = effects.install(resistances(state, host), host, frozenForEnemy, {
        ...effectInitial, resistable: true, expiration: effects.duration(20),
    });
    assert.equal(direct.value.get(advance(direct.state)).expiration.remaining, 12);
});

test("independently applied replacement Freeze uses its own specialized resistance dimension", () => {
    const { state, host } = fixture();
    let current = resistances(state, host);
    current = applyColdForAlly(current, host, null, 20);
    current = applyColdForAlly(current, host, null, 20);
    assert.equal(instances(current, host, coldForAlly).length, 0);
    const [frozen] = instances(current, host, frozenForAlly);
    assert.equal(frozen.expiration.remaining, 20);
    current = advance(current);
    assert.equal(effects.ref(frozen).get(current).expiration.remaining, 12);
});

test("Derived freeze construction rechecks its Cold scope after a reentrant interruption disables the parent", () => {
    let parent;
    const action = {
        id: "test-action", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd: state => effects.setEnabled(state, parent, false),
    };
    const { state, host } = fixture(action);
    let current = applyColdForEnemy(state, host, null, 10);
    parent = effects.ref(instances(current, host, coldForEnemy)[0]);
    current = actions.start(current, actions.ref(host.get(current).action.actions.get(action))).state;
    current = applyColdForEnemy(current, host, null, 10);
    const freezes = instances(current, host, frozenHolder).map(effects.ref);
    assert.equal(parent.get(current).lifecycle, "INACTIVE");
    assert.deepEqual(freezes.map(ref => ref.get(current).lifecycle), ["INACTIVE", "ACTIVE"]);
    current = effects.setEnabled(current, parent, true);
    assert.ok(freezes.every(ref => ref.get(current).lifecycle === "ACTIVE"));
});

test("a reentrant third Cold cannot steal an already accepted pair's second trigger", () => {
    const action = {
        id: "test-action", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd: (state, host) => applyColdForEnemy(state, host, null, 20),
    };
    const { state, host } = fixture(action);
    let current = applyColdForEnemy(state, host, null, 10);
    current = actions.start(current, actions.ref(host.get(current).action.actions.get(action))).state;
    current = applyColdForEnemy(current, host, null, 10);
    const parents = instances(current, host, coldForEnemy);
    assert.equal(parents.length, 3);
    assert.equal(instances(current, host, frozenHolder).length, 2);
    const withoutThird = effects.remove(current, effects.ref(parents[2]));
    assert.equal(instances(withoutThird, host, frozenHolder).length, 2);
    current = applyColdForEnemy(current, host, null, 20);
    assert.equal(instances(current, host, frozenHolder).length, 4);
    // The original pair expires together; the reentrantly added Cold pairs only with the fourth.
    for (let i = 0; i < 10; i++) current = advance(current);
    assert.equal(instances(current, host, frozenHolder).length, 2);
    assert.equal(actions.resolveSpeed(host.get(current)), 100);
});
