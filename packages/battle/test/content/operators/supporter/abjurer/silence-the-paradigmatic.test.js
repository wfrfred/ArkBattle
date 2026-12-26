// Contract: [淬羽赫默](../../../../../../../docs/content/operators/supporter/abjurer/silence-the-paradigmatic.md)
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle, player } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    placeOperator,
    near,
} from "../../../../helpers/scenario.js";
import * as unit from "../../../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/unit.js";
import {
    resolve,
    tokenId,
} from "../../../../../dist/content/operators/supporter/abjurer/silence-the-paradigmatic/parameters.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import {
    deployUnit,
    redeployUnit,
} from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { isBarrier, isUndead } from "../../../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    resolveRecoverySpeed,
    resolveMaxHp,
    increaseHp,
    lossCommitting,
} from "../../../../../dist/core/unit/capability/vitality/index.js";
import { ally, base, hit, hp, protection } from "./scenario.js";

function config(skillIndex, extra = {}) {
    return resolve({ ...base, skillIndex, ...extra }, tables);
}
const y = { id: "uniequip_003_slent2", level: 3 };

test("Wings doubles Rhine HP and low-health regeneration while sanctuary follows whole percentage bands", () => {
    const p = config(0, { module: { id: "uniequip_002_slent2", level: 3 }, potential: 5 });
    const friend = ally(battle(), [3, 1], { tags: { groups: ["rhine"], filters: [] } });
    const host = placeOperator(friend.state, unit.create(p), [2, 1]);
    const recipient = friend.ref.get(host.state);
    near(resolveMaxHp(recipient.definition.vitality, recipient.vitality), 1200);
    let state = advanceTo(hit(host.state, friend.ref, 721), 4);
    near(protection(state, friend.ref), 0.22);
    near(resolveRecoverySpeed(state, friend.ref.get(state)), p.attributes.attack * 0.16);
    state = advanceTo(increaseHp(state, friend.ref, 200).state, 7);
    near(resolveRecoverySpeed(state, friend.ref.get(state)), 0);
    state = advanceTo(hit(state, friend.ref, 400), 10);
    near(protection(state, friend.ref), 0.24);
});

test("Y projects strict half HP before receiving and retains its mark across a recipient's redeployment", () => {
    const friend = deployOperator(unit, config(0), [3, 1]);
    const host = placeOperator(friend.state, unit.create(config(0, { module: y })), [2, 1]);
    const capacity = friend.ref.get(host.state).definition.vitality.maxHp.default;
    const before = hit(host.state, friend.ref, capacity / 2 - 100);
    const equal = hit(before, friend.ref, 100);
    assert.equal(hp(equal, friend.ref), capacity / 2);
    assert.equal(forHost(equal, friend.ref).some(isBarrier), false);
    const saved = hit(before, friend.ref, 101);
    assert.equal(hp(saved, friend.ref), capacity / 2 + 100);
    near(
        forHost(saved, friend.ref).find(isBarrier).state.amount,
        host.ref.get(saved).definition.vitality.maxHp.default - 101,
    );
    const again = redeployUnit(retreat(saved, friend.ref), {
        card: friend.card,
        tilePosition: [3, 1],
        direction: "RIGHT",
        quote: null,
    });
    const state = hit(advanceTo(again.state, 5), again.value, capacity / 2 + 1);
    near(hp(state, again.value), capacity / 2 - 1);
});

test("Y grants a barrier before LOSS without absorbing that loss", () => {
    const friend = ally(battle(), [3, 1]);
    const host = placeOperator(
        hit(friend.state, friend.ref, 400),
        unit.create(config(0, { module: y })),
        [2, 1],
    );
    const equal = hit(host.state, friend.ref, 100);
    assert.equal(forHost(equal, friend.ref).some(isBarrier), false);
    const state = hit(host.state, friend.ref, 101, null, "TRUE", "LOSS");
    near(hp(state, friend.ref), 499);
    near(
        forHost(state, friend.ref).find(isBarrier).state.amount,
        host.ref.get(state).definition.vitality.maxHp.default * 0.5,
    );
});

test("Nightlight redeploys on the same card, competes with the caster and disappears with the window", () => {
    const host = deployOperator(unit, config(1), [2, 1]);
    const friend = ally(host.state, [4, 1]);
    const card = cards
        .all(host.state, player(host.state))
        .find((c) => c.unitDefinition.id === tokenId).ref;
    assert.equal(card.get(host.state).supply.stock, 0);
    const state = chargeAndRequest(friend.state, host.ref, 24);
    const request = { card, tilePosition: [5, 1], direction: null, quote: null };
    const first = deployUnit(state, request);
    assert.ok(first.value);
    near(protection(first.state, friend.ref), 0.3);
    const hurt = advanceTo(hit(first.state, friend.ref, 800), 4);
    near(protection(hurt, friend.ref), 0.72);
    const recalled = retreat(first.state, first.value);
    assert.equal(card.get(recalled).supply.stock, 1);
    assert.equal(card.get(recalled).supply.cooldown, 150);
    const closed = skills.finish(recalled, host.ref.get(recalled).skill.activation.ref);
    const reopened = chargeAndRequest(closed, host.ref, 24);
    assert.equal(card.get(reopened).supply.stock, 1);
    assert.equal(deployUnit(reopened, request).value, null);
    const second = deployUnit(advanceTo(reopened, 151), request);
    assert.ok(second.value);
    for (const ended of [advanceTo(second.state, 362), retreat(second.state, host.ref)]) {
        assert.equal(second.value.get(ended), undefined);
        assert.equal(card.get(ended).supply.stock, 0);
    }
});

test("Protocol leaves an earlier save alone, rescues once and preserves undead after STOP and retreat", () => {
    const host = deployOperator(unit, config(2), [2, 1]);
    const first = ally(host.state, [3, 1], {
        hooks: Hooks.empty().set(lossCommitting, {
            id: "save",
            priority: 0,
            invoke: (state, _ctx, pending) => ({ state, value: { ...pending, hp: 2 } }),
        }),
    });
    const second = ally(first.state, [4, 1]);
    let state = advanceUntil(
        chargeAndRequest(second.state, host.ref, 30),
        (state) => host.ref.get(state).skill.activation,
        8,
    );
    near(protection(state, second.ref), 0.18);
    state = hit(state, first.ref, 2000);
    assert.equal(isUndead(state, first.ref), false);
    state = hit(state, second.ref, 2000, second.ref);
    assert.equal(hp(state, second.ref), 1);
    assert.ok(isUndead(state, second.ref));
    assert.equal(host.ref.get(hit(state, host.ref, 9999)), undefined);
    state = step(state, [{ type: "SKILL", operation: "STOP", ref: host.ref }]);
    state = retreat(state, host.ref);
    assert.equal(hp(hit(state, second.ref, 2000), second.ref), 1);
    assert.equal(isUndead(advanceTo(state, state.tick + 301), second.ref), false);
});

test("Protocol counts a stopped activation with no rescue and carries its two uses on the card", () => {
    const host = deployOperator(unit, config(2), [2, 1]);
    function use(state, ref) {
        const active = advanceUntil(
            chargeAndRequest(state, ref, 30),
            (s) => ref.get(s).skill.activation,
            8,
        );
        return step(active, [{ type: "SKILL", operation: "STOP", ref }]);
    }
    const next = redeployUnit(retreat(use(host.state, host.ref), host.ref), {
        card: host.card,
        tilePosition: [2, 1],
        direction: "RIGHT",
        quote: null,
    });
    const spent = use(next.state, next.value);
    assert.equal(skills.modify(spent, next.value, 30, false).value.type, "REJECTED");
    const state = skills.modify(spent, next.value, 30, true).state;
    assert.equal(skills.request(state, next.value.get(state).skill.ref).value, false);
});
