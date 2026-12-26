// Contract: [Nightingale](../../../../../../../docs/content/operators/medic/multi-target-medic/nightingale.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import {
    target,
    placeOperator,
    deployOperator,
    operatorCard,
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
} from "../../../../helpers/scenario.js";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/medic/multi-target-medic/nightingale/parameters.js";
import * as nightingale from "../../../../../dist/content/operators/medic/multi-target-medic/nightingale/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { ordered } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";

const x = { id: "uniequip_002_cgbird", level: 3 };
const y = { id: "uniequip_003_cgbird", level: 3 };
function parameters(skillIndex, module = null) {
    return resolve(
        { elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module },
        tables,
    );
}

const ally = (state, position) => target(state, position, { side: { value: "ALLY" } });
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const resistance = (state, ref) => resolveResistance(state, ref.get(state));
function hit(state, receiver, type, power) {
    return damage.deal(
        state,
        damage.createRequest({
            source: null,
            target: receiver,
            applyWay: "NONE",
            attackHit: null,
            parameters: { type, attack: { power } },
        }),
    ).state;
}
function nextHeal(state) {
    return advanceUntil(
        state,
        (current) => current.events.some((event) => event.type === "HEAL"),
        120,
    );
}

test("RIN-X protection reaches the extra forward tile and amplifies another source's healing", () => {
    const host = placeOperator(battle(), nightingale.create(parameters(0, x)), [1, 1]);
    const friend = ally(host.state, [4, 1]);
    let state = advanceTo(friend.state, 1);
    near(resistance(state, friend.ref), 15);
    state = hit(state, friend.ref, "TRUE", 1000);
    state = heal(state, {
        source: friend.ref,
        target: friend.ref,
        parameters: { power: 100, multiplier: 1 },
    }).state;
    near(hp(state, friend.ref), 9105);
});

test("Arts Shield preserves group healing and consumes independent layers oldest first with one resistance bonus", () => {
    const host = placeOperator(battle(), nightingale.create(parameters(1, y)), [1, 1]);
    let state = skills.modify(host.state, host.ref, 16, false).state;
    state = advanceTo(state, 2);
    assert.equal(host.ref.get(state).skill.activation, null);
    const friends = [];
    for (const position of [
        [0, 1],
        [1, 0],
        [1, 2],
        [2, 1],
    ]) {
        const friend = ally(state, position);
        friends.push(friend.ref);
        state = hit(friend.state, friend.ref, "TRUE", 5000);
    }
    state = nextHeal(state);
    const first = state.tick;
    for (const friend of friends) {
        near(hp(state, friend), 5420);
        near(resistance(state, friend), 35);
    }
    state = nextHeal(state);
    const second = state.tick;
    const [one, two] = friends;
    near(resistance(state, one), 35);
    state = hit(state, two, "ARTS", 800);
    near(hp(state, two), 5840);
    state = hit(state, one, "ARTS", 400);
    near(hp(state, one), 5840);
    state = advanceTo(state, first + 151);
    state = hit(state, one, "PHYSICAL", 40);
    state = hit(state, one, "ARTS", 600);
    near(hp(state, one), 5788);
    near(resistance(state, one), 15);
    near(resistance(state, two), 35);
    state = advanceTo(state, second + 151);
    near(resistance(state, two), 15);
});

test("Sanctuary expands both auras and healing, dodges only Arts, and restores the default range", () => {
    const host = placeOperator(
        battle([], { rows: 5, rngState: 7 }),
        nightingale.create(parameters(2)),
        [1, 1],
    );
    const friend = ally(host.state, [1, 3]);
    let state = advanceTo(friend.state, 1);
    near(resistance(state, friend.ref), 0);
    state = advanceTo(chargeAndRequest(state, host.ref, 5), 3);
    near(resistance(state, friend.ref), 37.5);
    state = hit(state, friend.ref, "PHYSICAL", 1000);
    state = hit(state, friend.ref, "ARTS", 1000);
    near(hp(state, friend.ref), 9000);
    state = nextHeal(state);
    near(hp(state, friend.ref), 9756);
    state = skills.finish(state, skills.ref(host.ref.get(state).skill.activation));
    state = advanceTo(state, state.tick + 1);
    near(resistance(state, friend.ref), 0);
});

function deployCage(module = null) {
    const host = deployOperator(nightingale, parameters(0, module), [1, 1], { rngState: 24 });
    const card = cards
        .all(host.state, player(host.state))
        .find((candidate) => candidate.unitDefinition.id === tokenId).ref;
    const state = cards.deploy(host.state, {
        card,
        tilePosition: [2, 1],
        direction: null,
        quote: null,
    });
    const [cage] = card.get(state).units;
    assert.ok(cage);
    return { host, card, cage, state };
}

test("Identical operators keep separate Phantom cards in roster order even when deployed in reverse", () => {
    const entry = operatorCard(nightingale, parameters(0, null));
    const initial = battle([], {
        initialCards: [entry, entry],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [first, second, left, right] = ordered(initial, player(initial)).map(cards.ref);
    const place = (state, card, x) => cards.deploy(state, {
        card, tilePosition: [x, 1], direction: "RIGHT", quote: null,
    });
    const one = place(initial, second, 2);
    assert.equal(cards.isInHand(one, left.get(one)), false);
    assert.equal(cards.isInHand(one, right.get(one)), true);
    const both = place(one, first, 1);
    assert.deepEqual([left.get(both).supply.stock, right.get(both).supply.stock], [2, 2]);
    assert.deepEqual([...ordered(both, player(both)).map(cards.ref)], [first, second, left, right]);
});

test("Phantoms share stock across owner deployments and remain after withdrawal", () => {
    const { host, card, cage, state } = deployCage();
    assert.equal(account(state).dp.balance, account(host.state).dp.balance - 5);
    assert.equal(account(state).slot.used, 1);
    assert.equal(card.get(state).supply.stock, 1);
    assert.equal(card.get(state).supply.cooldown, 600);
    const hidden = retreat(state, host.ref);
    assert.equal(cards.isInHand(hidden, card.get(hidden)), false);
    assert.equal(cage.get(hidden).lifecycle, "ACTIVE");
    const ready = advanceTo(hidden, 2100);
    assert.equal(card.get(ready).supply.stock, 1);
    const returned = cards.deploy(ready, {
        card: host.card,
        tilePosition: [1, 1],
        direction: "RIGHT",
        quote: null,
    });
    assert.equal(cards.isInHand(returned, card.get(returned)), true);
    assert.equal(card.get(returned).supply.stock, 3);
});

test("Phantom receives protection but no ordinary healing and loses lethal HP each second", () => {
    const { state, cage } = deployCage();
    const before = advanceTo(state, 30);
    near(hp(before, cage), 6000);
    near(resistance(before, cage), 90);
    const first = advanceTo(before, 31);
    near(hp(first, cage), 5820);
    const last = advanceTo(first, 1020);
    near(hp(last, cage), 60);
    assert.equal(cage.get(advanceTo(last, 1021)), undefined);
});

test("RIN-Y upgrades the supply and physical dodge without refunding a withdrawn Phantom", () => {
    const { card, cage, state } = deployCage(y);
    assert.equal(card.get(state).supply.stock, 2);
    const dodged = hit(state, cage, "PHYSICAL", 100);
    near(hp(dodged, cage), 6000);
    const withdrawn = retreat(dodged, cage);
    assert.equal(cage.get(withdrawn), undefined);
    assert.equal(account(withdrawn).dp.balance, account(state).dp.balance);
    assert.equal(card.get(withdrawn).supply.stock, 2);
});
