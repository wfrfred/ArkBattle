// Contract: [Mudrock](../../../../../../../docs/content/operators/defender/juggernaut/mudrock.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { shieldConsumed, shieldRecharged } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/event.js";
import { shieldLayers } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/talent.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, near, placeOperator, target, chargeAndActivate } from "../../../../helpers/scenario.js";
import { advance as advanceBlocking } from "../../../../../dist/core/battle/blocking/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { advance as advanceEffects, forHost } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";

const base = { module: null, elite: 2, level: 90, potential: 1, skillIndex: 1, skillLevel: 7, trust: 100 };
const { maxHp: baseMaxHp, attack: baseAttack } = resolve(base, tables).attributes;
const x3 = { module: { id: "uniequip_002_mudrok", level: 3 } };
const x3MaxHp = resolve({ ...base, ...x3 }, tables).attributes.maxHp;
const hp = (state, host) => host.get(state).vitality.health.hp;
const sp = (state, host) => host.get(state).skill.sp.value;
const stunned = (state, host) => forHost(state, host).some(effect => effect.definition === stun);
const hit = (state, host, power = 100, source = null) => damage(state, { attackHit: null,
    source, target: host, parameters: parameters(power, "TRUE"),
});

function setup(configuration = {}) {
    return placeOperator(battle(), create(resolve({ ...base, ...configuration }, tables)), [0, 0]);
}

function moveSpeed(state, host) {
    const self = host.get(state);
    return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, state, self);
}

test("Shield layers recharge continuously and a successful X shield block heals and grants SP", () => {
    const { state: initial, ref: host } = setup(x3);
    assert.equal(shieldLayers(initial, host), 1);
    assert.ok(!initial.events.some(event => isContentEvent(event, shieldRecharged)));
    let state = advanceTo(initial, 350);
    const first = hit(state, host);
    assert.equal(first.value.received.reason, "BLOCKED");
    const second = hit(advanceTo(first.state, 400), host);
    assert.equal(second.value.received.reason, "BLOCKED");
    const exposed = hit(second.state, host, 2000);
    assert.equal(exposed.value.application.hpLoss, 2000);
    state = modify(exposed.state, host, -sp(exposed.state, host), false).state;

    const recharged = advanceEffects(advanceTo(state, 539));
    const recovered = hit(recharged, host, 2000);
    assert.equal(shieldLayers(recharged, host), 1);
    assert.equal(shieldLayers(recovered.state, host), 0);
    const feedback = recovered.state.events.filter(event =>
        isContentEvent(event, shieldRecharged) || isContentEvent(event, shieldConsumed) || event.type === "HEAL"
    );
    assert.deepEqual(feedback.map(event => event.tick), [539, 539, 539]);
    assert.ok(isContentEvent(feedback[0], shieldRecharged));
    assert.deepEqual(feedback[0].payload, { unit: host, position: [0, 0], remaining: 1 });
    assert.ok(isContentEvent(feedback[1], shieldConsumed));
    assert.deepEqual(feedback[1].payload, { unit: host, position: [0, 0], remaining: 0 });
    assert.equal(feedback[2].type, "HEAL");
    assert.equal(recovered.value.received.reason, "BLOCKED");
    near(hp(recovered.state, host), x3MaxHp - 2000 + x3MaxHp * 0.23);
    assert.equal(sp(recovered.state, host), 3);
    const unshielded = hit(recovered.state, host);
    assert.equal(unshielded.value.application.hpLoss, 100);
    assert.equal(sp(unshielded.state, host), 4);
});

test("Sarkaz damage is reduced even when no shield remains", () => {
    const { state, ref: host } = setup();
    const sarkaz = target(state, [4, 0], { tags: { groups: [], filters: ["sarkaz"] } });
    const ordinary = target(sarkaz.state, [5, 0]);
    const exposed = hit(ordinary.state, host).state;
    const reduced = hit(exposed, host, 100, sarkaz.ref);
    near(reduced.value.application.hpLoss, 70);
    assert.equal(hit(reduced.state, host, 100, ordinary.ref).value.application.hpLoss, 100);
});

test("S2 needs a target to start, hits current targets on release and heals even if all leave", () => {
    const { state: initial, ref: host } = setup();
    let state = hit(initial, host).state;
    state = hit(state, host, 2000).state;
    state = step(modify(state, host, 5, false).state, []);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(sp(state, host), 5);

    const first = target(state, [1, 0]);
    const departing = target(first.state, [0, 1]);
    const arriving = target(departing.state, [5, 0]);
    const before = hp(arriving.state, host);
    state = step(arriving.state, []);
    assert.ok(host.get(state).skill.activation);
    assert.equal(hp(state, host), before);
    assert.equal(hp(state, first.ref), 10000);
    assert.equal(hp(state, departing.ref), 10000);

    state = update(state, departing.ref, appear([4, 0]));
    const empty = update(state, first.ref, appear([3, 0]));
    state = update(state, arriving.ref, appear([0, 1]));
    state = advanceUntil(state, next => hp(next, first.ref) < 10000, 60);
    near(hp(state, host), before + baseMaxHp * 0.05);
    for (const recipient of [first.ref, arriving.ref]) near(hp(state, recipient), 10000 - baseAttack * 2.1);
    assert.ok(stunned(state, first.ref));
    assert.equal(hp(state, departing.ref), 10000);

    const healed = advanceTo(empty, state.tick);
    near(hp(healed, host), before + baseMaxHp * 0.05);
    for (const enemy of [first.ref, departing.ref, arriving.ref]) assert.equal(hp(healed, enemy), 10000);

    state = advanceUntil(state, next => host.get(next).skill.activation === null, 60);
    state = hit(state, host).state;
    assert.equal(sp(state, host), 1);
});

test("S3 shelters, slows nearby enemies, then awakens with a stun and multi-target attacks", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 2 });
    const fields = {
        vitality: vitality(100000),
        locomotion: { halfBodyWidth: 0, speed: attribute(0.1, 0), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    };
    const first = target(initial, [1, 0], fields, { locomotion: { mode: "WALK" } });
    const second = target(first.state, [1, 0], fields, { locomotion: { mode: "WALK" } });
    const third = target(second.state, [1, 0], fields, { locomotion: { mode: "WALK" } });
    const blocked = target(third.state, [0.6, 0], { ...fields, blockable: { volume: 1, restrictions: [] } }, { locomotion: { mode: "WALK" } });
    const highHatred = target(blocked.state, [1, 0], {
        ...fields,
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    }, { locomotion: { mode: "WALK" } });
    const state = advanceBlocking(highHatred.state);
    assert.equal(host.get(state).blocker.relations.length, 1);
    const activated = chargeAndActivate(state, host, 100);
    assert.ok(activated.value);
    let current = activated.state;
    assert.equal(host.get(current).blocker.relations.length, 0);
    assert.equal(hit(current, host).value.type, "REJECTED");
    near(moveSpeed(current, blocked.ref), 0.04);
    current = advanceUntil(current, next => !isInvincible(next, host), 330);
    assert.equal(hp(current, blocked.ref), 100000);
    assert.ok(stunned(current, blocked.ref));
    near(moveSpeed(current, blocked.ref), 0.1);

    current = advanceUntil(current, next => next.events.some(event => event.type === "DAMAGE" && event.target !== host), 60);
    const hits = current.events.filter(event => event.type === "DAMAGE" && event.target !== host);
    assert.deepEqual(new Set(hits.map(event => event.target)), new Set([first.ref, second.ref, third.ref]));
    for (const hit of hits) near(hit.amount, baseAttack * 2);

    current = advanceUntil(current, next => host.get(next).skill.activation === null, 630);
    current = advanceUntil(current, next => next.events.some(event => event.type === "DAMAGE" && event.target !== host), 60);
    const ordinary = current.events.filter(event => event.type === "DAMAGE" && event.target !== host);
    assert.equal(ordinary.length, 1);
    near(ordinary[0].amount, baseAttack);
});
