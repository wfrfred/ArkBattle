// Contract: [Eyjafjalla the Hvit Aska](../../../../../../../docs/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { attribute, elemental } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { isRecovering } from "../../../../../dist/core/unit/capability/elemental/index.js";
import { setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { finish, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { ref, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";

const x = { id: "uniequip_002_agoat2", level: 3 };
const y = { id: "uniequip_003_agoat2", level: 3 };

function setup(skillIndex, module = null) {
    const p = resolve(
        { elite: 2, level: 90, potential: 5, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
    const medic = placeOperator(battle(), create(p), [1, 1]);
    return { state: medic.state, host: medic.ref, attack: p.attributes.attack };
}
function ally(state, position) {
    return target(state, position, {
        side: { value: "ALLY" },
        elemental: { ...elemental(allyBursts), maxEp: attribute(10000, 1) },
    });
}
function injure(state, target, power, type = "BURN") {
    return ep.deal(state, {
        source: null,
        target,
        parameters: { type, power },
        nature: "DAMAGE",
        applyWay: "NONE",
        attackType: "NONE",
    }).state;
}
function wound(state, target, power) {
    return damage(state, {
        attackHit: null,
        source: null,
        target,
        parameters: parameters(power, "TRUE"),
    }).state;
}
const remaining = (state, target) => target.get(state).elemental.ep.BURN;
function maximum(state, target) {
    const unit = target.get(state);
    return resolveMaxHp(unit.definition.vitality, unit.vitality);
}
const heals = (state) => state.events.filter((e) => e.type === "HEAL");
const epHeals = (state) => state.events.filter((e) => e.type === "ELEMENTAL_INJURY_HEALED");

test("An EP-only hit installs Mist and Cloud Cover refreshes its ATK without delaying the first pulse", () => {
    const medic = setup(1, x);
    const first = ally(medic.state, [2, 1]);
    const second = ally(first.state, [3, 1]);
    let state = advanceUntil(
        injure(second.state, first.ref, 4000),
        (s) => epHeals(s).length > 0,
        40,
    );
    near(epHeals(state)[0].amount, medic.attack * 0.6);
    const start = epHeals(state)[0].tick;
    state = advanceTo(state, start + 7);
    state = wound(wound(state, first.ref, 4000), second.ref, 4000);
    state = update(
        state,
        medic.host,
        setAttackContribution({
            id: "test/boost",
            group: null,
            value: [modifier({ addition: 100 })],
        }),
    );
    state = advanceTo(chargeAndRequest(state, medic.host, 100), start + 16);
    assert.deepEqual(
        heals(state).map((e) => e.targetUnitId),
        [first.ref.id, second.ref.id],
    );
    const refreshed = medic.attack + 100;
    near(heals(state)[0].amount, refreshed);
    state = advanceUntil(state, (s) => heals(s).length > 0, 30);
    assert.equal(heals(state)[0].tick, start + 30);
    near(heals(state)[0].amount, refreshed * 0.2);
    near(epHeals(state)[0].amount, refreshed * 0.2 * 0.6);
});

test("Silent Drizzle reselects two independent projectiles and starts each ally's EP pulse on contact", () => {
    const medic = setup(0, x);
    const first = ally(medic.state, [2, 1]);
    const second = ally(first.state, [4, 1]);
    let state = modify(wound(second.state, first.ref, 3000), medic.host, 100, false).state;
    state = advanceTo(state, 22);
    state = wound(state, second.ref, 3000);
    const third = ally(state, [3, 2]);
    state = install(injure(third.state, third.ref, 1000), third.ref, healFree, {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
    const entered = state.tick;
    const power = medic.attack * 1.4;
    state = advanceUntil(state, (s) => heals(s).length > 0, 25);
    assert.equal(heals(state)[0].targetUnitId, first.ref.id);
    near(heals(state)[0].amount, power);
    state = advanceUntil(state, (s) => heals(s).length > 0, 15);
    assert.equal(heals(state)[0].targetUnitId, second.ref.id);
    near(heals(state)[0].amount, power);
    state = advanceUntil(state, (s) => epHeals(s).some((e) => e.targetUnitId === third.ref.id), 20);
    const pulse = epHeals(state).find((e) => e.targetUnitId === third.ref.id);
    assert.equal(pulse.tick, entered + 30);
    near(pulse.amount, power * 0.08);
});

test("Cloud Cover spends its shared pool only on positive damage, even during recovery", () => {
    const medic = setup(1, x);
    let state = advanceTo(chargeAndRequest(medic.state, medic.host, 100), 9);
    const first = ally(state, [2, 1]);
    const second = ally(first.state, [3, 1]);
    const recovering = ally(second.state, [4, 1]);
    state = step(injure(recovering.state, recovering.ref, 10000, "NECROSIS"), []);
    assert.ok(isRecovering(recovering.ref.get(state)));
    state = injure(state, recovering.ref, 1000);
    state = injure(state, first.ref, 3000);
    assert.equal(remaining(state, first.ref), 10000);
    state = update(
        state,
        first.ref,
        setHook(ep.beforeReceive, {
            id: "flat-reduction",
            priority: -1,
            invoke: (state, _, pending) => ({
                state,
                value: { ...pending, amount: pending.amount - 100 },
            }),
        }),
    );
    state = injure(state, first.ref, 100);
    state = injure(state, second.ref, 2000);
    near(remaining(state, second.ref), 10000 - (6000 * 0.86 - medic.attack * 9));
});

test("Recasting replaces the unspent shield and renews the deadline while leaving allies lose protection", () => {
    const medic = setup(1, x);
    const first = ally(medic.state, [2, 1]);
    const second = ally(first.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(second.state, medic.host, 100), 31);
    state = injure(state, first.ref, 1000);
    assert.equal(medic.host.get(state).skill.activation, null);
    state = advanceTo(chargeAndRequest(state, medic.host, 100), 40);
    state = step(update(state, first.ref, setPosition([7, 1])), []);
    state = injure(state, first.ref, 100);
    near(remaining(state, first.ref), 9900);
    state = advanceTo(state, 610);
    const before = remaining(state, second.ref);
    state = injure(state, second.ref, 6000);
    near(remaining(state, second.ref), before - (6000 * 0.86 - medic.attack * 9));
});

test("Volcanic Echoes reranks each segment, favors fresh targets, then revisits and caps Mist at three", () => {
    const medic = setup(2, x);
    const first = ally(medic.state, [7, 1]);
    const second = ally(first.state, [7, 2]);
    let state = chargeAndRequest(wound(second.state, first.ref, 7000), medic.host, 100);
    state = advanceTo(state, 14);
    near(maximum(state, first.ref), 15000);
    state = injure(state, first.ref, 5000);
    near(remaining(state, first.ref), 8500);
    state = advanceUntil(state, (s) => heals(s).length > 0, 15);
    const initial = heals(state)[0];
    near(initial.amount, medic.attack * 0.6);
    near(epHeals(state)[0].amount, medic.attack * 0.6 * 0.6);
    state = wound(state, second.ref, 50);
    const hits = [initial];
    while (hits.length < 5) {
        state = advanceUntil(state, (s) => heals(s).length > 0, 8);
        hits.push(...heals(state));
    }
    assert.deepEqual(
        hits.map((e) => e.targetUnitId),
        [first.ref.id, second.ref.id, first.ref.id, first.ref.id, first.ref.id],
    );
    assert.deepEqual(
        hits.map((e) => e.tick - initial.tick),
        [0, 6, 12, 18, 24],
    );
    state = advanceTo(state, initial.tick + 31);
    near(heals(state)[0].amount, medic.attack * 0.3);
    near(epHeals(state)[0].amount, medic.attack * 0.3 * 0.6);
});

test("Volcanic Echoes skips full targets and keeps global ash and WDM-Y until the ending action finishes", () => {
    const medic = setup(2, y);
    const outside = ally(medic.state, [7, 1]);
    let state = injure(outside.state, outside.ref, 1);
    state = step(state, []);
    assert.equal(resolveSpeed(medic.host.get(state)), 100);
    state = chargeAndRequest(state, medic.host, 100);
    state = advanceTo(state, 15);
    assert.equal(resolveSpeed(medic.host.get(state)), 108);
    state = advanceUntil(state, (s) => epHeals(s).length > 0, 15);
    near(epHeals(state)[0].amount, 1);
    for (let i = 0; i < 25; i++) {
        state = step(state, []);
        assert.equal(epHeals(state).length, 0);
    }
    state = step(injure(state, outside.ref, 1000), []);
    const end = state.tick;
    state = finish(state, ref(medic.host.get(state).skill.activation));
    state = advanceTo(state, end + 10);
    near(maximum(state, outside.ref), 14000);
    assert.equal(resolveSpeed(medic.host.get(state)), 108);
    state = step(state, []);
    near(maximum(state, outside.ref), 10000);
    assert.equal(resolveSpeed(medic.host.get(state)), 100);
});
