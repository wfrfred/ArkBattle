// Contract: [Viviana](../../../../../../../docs/content/operators/guard/arts-fighter/viviana.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../../dist/content/common/capabilities.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/viviana/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/viviana/unit.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10 };
const elite = { rank: { value: "ELITE" } };
const action = { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] };

function setup(skillIndex, module = null, rngState = 7) {
    const parameters = resolve({ ...profile, skillIndex, module }, tables);
    const actor = placeOperator(battle([], { rngState }), create(parameters), [1, 1]);
    return { host: actor.ref, state: actor.state, parameters };
}

function observe(state, ticks = 30) {
    const hits = [];
    for (let i = 0; i < ticks; i++) {
        state = step(state, []);
        hits.push(...state.events.filter((event) => event.type === "DAMAGE"));
    }
    return { state, hits };
}

test("S1 keeps the charged reach after SP loss and reselects each strike until the skill ends", () => {
    const { host, state: initial } = setup(0);
    const first = target(initial, [4, 1], { vitality: vitality(1) });
    const next = target(first.state, [4, 1]);
    let state = skills.modify(next.state, host, 8, false).state;
    state = skills.modify(state, host, -3, false).state;
    const round = observe(state);
    assert.deepEqual(
        round.hits.map((hit) => hit.targetUnitId),
        [first.ref.id, next.ref.id, next.ref.id],
    );
    assert.equal(host.get(round.state).skill.sp.value, 0);
    state = advanceUntil(round.state, (current) => host.get(current).skill.activation === null, 20);
    assert.equal(observe(state, 50).hits.length, 0);
});

test("Δ converts applied arts damage into burn and only the next S1 strike gains an elemental addition", () => {
    const { host, parameters, state: initial } = setup(0, { id: "uniequip_002_vvana", level: 3 });
    const victim = target(initial, [2, 1], {
        ...elite,
        elemental: elemental(enemyBursts),
        vitality: vitality(30000, { resistance: attribute(25) }),
    });
    let state = ep.deal(victim.state, {
        source: null,
        target: victim.ref,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "BURN", power: 760 },
    }).state;
    state = skills.modify(state, host, 6, false).state;
    const round = observe(state);
    const attack = parameters.attributes.attack;
    assert.deepEqual(
        round.hits.map((hit) => hit.damageType),
        ["ARTS", "ELEMENTAL", "ELEMENTAL", "ARTS"],
    );
    near(round.hits[0].amount, attack * 2 * 0.75 * 1.16);
    near(round.hits[1].amount, 7000);
    near(round.hits[2].amount, attack * 0.15);
    near(round.hits[3].amount, attack * 2 * 0.95 * 1.16);
    assert.equal(host.get(round.state).skill.sp.value, 2);
});

test("S2 steals independently from both targets, caps its gain and cleans both sides with the activation", () => {
    const { host, state: initial } = setup(1, null, 4);
    const weak = target(initial, [2, 1], { action, vitality: vitality(1) });
    const first = target(weak.state, [2, 1], { action });
    const second = target(first.state, [2, 1], { action });
    const start = chargeAndRequest(second.state, host, 25);
    const speeds = (state) =>
        [host, first.ref, second.ref].map((ref) => resolveSpeed(ref.get(state)));
    const round = observe(start);
    assert.deepEqual(
        round.hits.map((hit) => hit.targetUnitId),
        [weak.ref.id, first.ref.id, first.ref.id, second.ref.id],
    );
    assert.deepEqual(speeds(round.state), [140, 60, 60]);
    const activation = host.get(round.state).skill.activation;
    const ended = skills.finish(round.state, activation.ref);
    assert.deepEqual(speeds(ended), [100, 100, 100]);
    const ordinary = observe(chargeAndRequest(ended, host, 25));
    assert.deepEqual(
        ordinary.hits.map((hit) => hit.targetUnitId),
        [first.ref.id, second.ref.id],
    );
    assert.deepEqual(speeds(ordinary.state), [100, 100, 100]);

    const missed = observe(
        update(
            start,
            host,
            setHitRateContribution("ARTS", {
                id: "test/miss",
                group: null,
                value: [modifier({ finalScaler: 0 })],
            }),
        ),
    );
    assert.deepEqual(
        missed.hits.map((hit) => hit.amount),
        [0, 0, 0, 0],
    );
    assert.deepEqual(speeds(missed.state), [100, 100, 100]);
});

test("S3 locks the preferred elite, extends only subsequent casts and resets on redeployment", () => {
    const { host, parameters, state: initial } = setup(2);
    const normal = target(initial, [2, 1]);
    const weak = target(normal.state, [2, 1], { ...elite, vitality: vitality(1) });
    const distant = target(weak.state, [4, 1], elite);
    const close = target(distant.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const blocked = observe(chargeAndRequest(acquire(close.state, host, close.ref), host, 25));
    assert.deepEqual(blocked.hits.map(hit => hit.targetUnitId), [close.ref.id, close.ref.id]);

    const first = observe(chargeAndRequest(distant.state, host, 25));
    assert.deepEqual(
        first.hits.map((hit) => hit.targetUnitId),
        [weak.ref.id],
    );
    const activation = host.get(first.state).skill.activation;
    assert.equal(activation.duration.endsAtTick - activation.startedAtTick, 450);
    const ended = skills.finish(first.state, activation.ref);
    const next = observe(chargeAndRequest(ended, host, 25));
    assert.deepEqual(
        next.hits.map((hit) => hit.targetUnitId),
        Array(3).fill(distant.ref.id),
    );
    const enhanced = host.get(next.state).skill.activation;
    assert.equal(enhanced.duration.endsAtTick - enhanced.startedAtTick, 750);
    const deployed = placeOperator(
        remove(next.state, host, { reason: "RETREAT" }),
        create(parameters),
        [1, 1],
    );
    const reset = observe(chargeAndRequest(deployed.state, deployed.ref, 25));
    assert.deepEqual(
        reset.hits.map((hit) => hit.targetUnitId),
        Array(2).fill(normal.ref.id),
    );
});

test("Y3 rolls each S3 hit and spends a shield only when enemy melee damage is blocked", () => {
    const { host, state: initial } = setup(2, { id: "uniequip_003_vvana", level: 3 }, 22);
    const attacker = target(initial, [2, 1], elite);
    const round = observe(chargeAndRequest(attacker.state, host, 25));
    const request = damage.createRequest({
        source: attacker.ref,
        target: host,
        attackHit: null,
        applyWay: "MELEE",
        parameters: { type: "TRUE", attack: { power: 100 } },
    });
    const ranged = damage.deal(round.state, { ...request, applyWay: "RANGED" });
    assert.equal(ranged.value.type, "APPLIED");
    const forbidden = damage.apply(
        damage.output(damage.formula(ranged.state, request, attacker.ref)),
        { exclude: [], forbidden: new Set(["BLOCKED"]) },
    );
    assert.equal(forbidden.value.type, "APPLIED");
    const first = damage.deal(forbidden.state, request);
    const second = damage.deal(first.state, request);
    assert.equal(first.value.received.reason, "BLOCKED");
    assert.equal(second.value.received.reason, "BLOCKED");
    assert.equal(damage.deal(second.state, request).value.type, "APPLIED");
});

test("Δ1 inherits a failed hit and still gives both outputs their own shield roll", () => {
    const { host, state: initial } = setup(0, { id: "uniequip_002_vvana", level: 1 }, 0);
    const victim = target(initial, [2, 1], { ...elite, elemental: elemental(enemyBursts) });
    const burning = ep.deal(victim.state, {
        source: null,
        target: victim.ref,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "BURN", power: 1000 },
    }).state;
    const strike = damage.createRequest({
        source: host,
        target: victim.ref,
        applyWay: "MELEE",
        attackHit: "HIT_FAILED",
        parameters: { type: "ARTS", attack: { power: 100 } },
    });
    const missed = damage.deal(burning, strike);
    assert.deepEqual(
        missed.state.events
            .slice(burning.events.length)
            .filter((event) => event.type === "DAMAGE")
            .map((hit) => [hit.damageType, hit.amount]),
        [
            ["ELEMENTAL", 0],
            ["ARTS", 0],
        ],
    );
    const counter = damage.createRequest({
        source: victim.ref,
        target: host,
        applyWay: "MELEE",
        attackHit: null,
        parameters: { type: "ARTS", attack: { power: 100 } },
    });
    assert.equal(damage.deal(missed.state, counter).value.received.reason, "BLOCKED");
});
