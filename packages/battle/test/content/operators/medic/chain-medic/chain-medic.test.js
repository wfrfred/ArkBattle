// Contract: [Chain medic](../../../../../../../docs/content/operators/medic/chain-medic/README.md#共享程序与边界).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { target, placeOperator, advanceUntil, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/medic/chain-medic/papyrus/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/chain-medic/papyrus/unit.js";
import { launcher } from "../../../../../dist/content/operators/medic/chain-medic/projectile.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";

const configuration = {
    elite: 2,
    level: 80,
    potential: 1,
    trust: 100,
    skillIndex: 0,
    skillLevel: 10,
    module: null,
};
const healFreeInitial = {
    source: null,
    scopes: [],
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
};
const ally = (state, position) => target(state, position, { side: { value: "ALLY" } });
const hit = (state, receiver, amount) => {
    const request = damage.createRequest({
        attackHit: null,
        source: null,
        target: receiver,
        parameters: { type: "TRUE", attack: { power: amount } },
        applyWay: "NONE",
    });
    return damage.deal(state, request).state;
};

test("Chain healing selects a new primary on arrival, jumps through a full-HP airborne ally, and heals bound targets despite later healFree", () => {
    const p = resolve(configuration, tables);
    const host = placeOperator(battle(), create(p), [0, 1]);
    const original = ally(host.state, [3, 1]);
    const attached = [];
    const launch = launcher("test-chain", p.chain, 1, (state, _source, receiver) => {
        attached.push(receiver.id);
        return receiver === first.ref
            ? install(state, last.ref, healFree, healFreeInitial).state
            : state;
    });
    const shot = launch(original.state, host.ref, original.ref);
    const first = ally(remove(shot.state, original.ref, { reason: "RETREAT" }), [3, 1]);
    const denied = ally(first.state, [3, 0]);
    const old = ally(denied.state, [4, 0]);
    const bridge = target(old.state, [4, 2], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const last = ally(bridge.state, [5, 2]);
    let state = hit(hit(hit(last.state, first.ref, 1000), denied.ref, 2000), last.ref, 1000);
    state = install(state, denied.ref, healFree, healFreeInitial).state;

    state = advanceUntil(state, (current) => shot.value.get(current) === undefined, 40);
    const healing = state.events.filter((event) => event.type === "HEAL");
    assert.deepEqual(
        healing.map((event) => event.targetUnitId),
        [first.ref.id, bridge.ref.id, last.ref.id],
    );
    assert.deepEqual(attached, [first.ref.id, bridge.ref.id]);
    near(healing[0].amount, p.attributes.attack);
    near(healing[1].amount, 0);
    near(healing[2].amount, p.attributes.attack * 0.75 ** 2);
    near(denied.ref.get(state).vitality.health.hp, 8000);
});

test("A healFree exception admits attachments independently of the free segment and its decay exemptions", () => {
    const p = resolve(configuration, tables);
    const host = placeOperator(battle(), create(p), [0, 1]);
    const list = [];
    let state = host.state;
    for (let i = 0; i < 5; i++) {
        const unit = ally(state, [2 + i, 1]);
        state = hit(unit.state, unit.ref, 4000);
        list.push(unit.ref);
    }
    state = install(state, list[0], healFree, healFreeInitial).state;
    const attached = [];
    const launch = launcher(
        "test-exceptions",
        {
            ...p.chain,
            healFreeException: (_source, target) => target.ref === list[0],
            freeTarget: {
                matches: (_source, target) => target.ref === list[1],
                exemptionsAfter: 2,
            },
        },
        1,
        (battle, _source, target) => {
            attached.push(target);
            return battle;
        },
    );
    const shot = launch(state, host.ref, list[0]);
    state = advanceUntil(shot.state, (s) => !shot.value.get(s), 30);
    assert.deepEqual(attached, list.slice(0, 4));
    const amounts = state.events.filter((e) => e.type === "HEAL").map((e) => e.amount);
    assert.deepEqual(
        amounts,
        [1, 0.75, 0.75, 0.75].map((x) => x * p.attributes.attack),
    );
});
