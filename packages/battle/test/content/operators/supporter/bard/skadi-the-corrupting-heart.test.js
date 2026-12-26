// Contract: [浊心斯卡蒂](../../../../../../../docs/content/operators/supporter/bard/skadi-the-corrupting-heart.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { createRequest, deal } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { tokenId } from "../../../../../dist/content/operators/supporter/bard/skadi-the-corrupting-heart/parameters.js";
import { isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { skadiHost, ally, attach, attack, speed, hp, x, y } from "./scenario.js";

function seaborn(state, position) {
    const card = cards.all(state, player(state)).find((c) => c.unitDefinition.id === tokenId);
    const deployed = deployUnit(state, {
        card: card.ref,
        tilePosition: position,
        direction: null,
        quote: null,
    });
    assert.ok(deployed.value);
    return { card: card.ref, state: deployed.state, ref: deployed.value };
}

test("The same Seaborn card recycles on expiry and owner departure, gated by the active owner", () => {
    const host = skadiHost(0, x);
    const token = seaborn(host.state, [6, 3]);
    const initial = token.card.get(host.initial);
    assert.equal(initial.supply.stock, 1);
    assert.equal(cards.isInHand(host.initial, initial), false);
    assert.equal(account(host.state).dp.balance - account(token.state).dp.balance, 5);
    assert.equal(account(token.state).slot.used, 1);
    assert.ok(isInvincible(token.state, token.ref));
    let state = advanceTo(token.state, 899);
    assert.ok(token.ref.get(state));
    state = advanceTo(state, 900);
    assert.equal(token.ref.get(state), undefined);
    assert.equal(token.card.get(state).supply.cooldown, 750);
    const second = seaborn(advanceTo(state, 1650), [2, 3]);
    state = retreat(second.state, host.ref);
    assert.equal(second.ref.get(state), undefined);
    assert.equal(token.card.get(state).supply.cooldown, 750);
    assert.equal(cards.isInHand(state, token.card.get(state)), false);
    state = advanceTo(state, 3750);
    const again = deployUnit(state, {
        card: host.card,
        tilePosition: [3, 3],
        direction: "RIGHT",
        quote: null,
    });
    assert.ok(again.value);
    assert.ok(cards.isInHand(again.state, token.card.get(again.state)));
    assert.equal([...cards.all(again.state, player(again.state))].length, 2);
});

test("S1 heals before raising MaxHP and splits the balance after BAR-Y only once across both zones", () => {
    const host = skadiHost(0, y);
    const friend = ally(host.state, [4, 3]);
    const token = seaborn(friend.state, [5, 3]);
    let state = attach(token.state, host.ref, healFree);
    state = applyAdjustment(state, {
        source: null,
        killer: null,
        target: host.ref,
        delta: -700,
    }).state;
    state = chargeAndRequest(advanceTo(state, 1), host.ref, 50);
    near(hp(state, host.ref), 1603 * 2.7);
    near(speed(state, friend.ref), 448 * 1.09 * 0.8);
    assert.ok(token.ref.get(state).skill.activation);
    state = deal(
        state,
        createRequest({
            source: null,
            target: friend.ref,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "ARTS", attack: { power: 730 } },
        }),
    ).state;
    assert.deepEqual(
        state.events.filter((e) => e.type === "DAMAGE").map((e) => [e.target, e.amount]),
        [
            [host.ref, 350],
            [friend.ref, 350],
        ],
    );
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    assert.equal(token.ref.get(state).skill.activation, null);
    near(speed(state, friend.ref), 448 * 1.09 * 0.1);
});

test("A late Seaborn finds an existing hunter for BAR-Y only once per deployment", () => {
    const host = skadiHost(0, y, 5);
    const hunter = ally(host.state, [7, 3], ["abyssal"]);
    let state = advanceTo(hunter.state, 1);
    const token = seaborn(state, [6, 3]);
    state = advanceTo(token.state, 2);
    near(attack(state, host.ref), 475 * 1.23);
    near(resolveDefense(state, host.ref.get(state)), 296 * 1.08);
    assert.equal(host.ref.get(state).skill.sp.value, 33);
    state = retreat(state, token.ref);
    state = advanceTo(state, 902);
    near(attack(state, host.ref), 475);
    state = skills.modify(state, host.ref, -40, false).state;
    const before = host.ref.get(state).skill.sp.value;
    state = advanceTo(seaborn(state, [6, 3]).state, 903);
    assert.equal(host.ref.get(state).skill.sp.value, before);
});

test("S2 auto-activates, samples the owner and counts overlapping allies once for BAR-X", () => {
    const host = skadiHost(1, x);
    const friend = ally(host.state, [4, 3]);
    const token = seaborn(friend.state, [5, 3]);
    let state = advanceTo(skills.modify(token.state, host.ref, 56, false).state, 1);
    near(attack(state, host.ref), 453 * 1.06);
    near(attack(state, friend.ref), 10 + 453 * 1.06 * 0.6);
    near(resolveDefense(state, friend.ref.get(state)), 280 * 0.6);
    near(speed(state, friend.ref), 453 * 1.06 * 0.2);
    const other = ally(state, [6, 3]);
    state = advanceTo(other.state, 2);
    near(attack(state, host.ref), 453 * 1.14);
    near(attack(state, friend.ref), 10 + 453 * 1.06 * 0.6);
    state = advanceTo(state, 31);
    near(attack(state, friend.ref), 10 + 453 * 1.14 * 0.6);
    near(attack(state, other.ref), 10 + 453 * 1.14 * 0.6);
});

test("S3 stops regeneration, loses HP once and runs separate airborne damage clocks for late resonance", () => {
    const host = skadiHost(2);
    const friend = ally(host.state, [4, 3]);
    const enemy = target(friend.state, [4, 3], { layer: { type: "AIR" } });
    let state = chargeAndRequest(advanceTo(enemy.state, 1), host.ref, 35);
    near(speed(state, friend.ref), 0);
    near(attack(state, friend.ref), 10 + 418 * 1.06 * 1.1);
    const token = seaborn(advanceTo(state, 11), [5, 3]);
    assert.ok(token.ref.get(token.state).skill.activation);
    state = advanceTo(token.state, 32);
    near(hp(state, host.ref), 1603 * 0.95);
    near(hp(state, enemy.ref), 10000 - 418 * 1.06 * 0.7);
    state = advanceTo(state, 42);
    near(hp(state, enemy.ref), 10000 - 2 * 418 * 1.06 * 0.7);
    state = advanceTo(retreat(state, token.ref), 73);
    near(hp(state, enemy.ref), 10000 - 3 * 418 * 1.06 * 0.7);
});
