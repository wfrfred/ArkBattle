// Contract: [行商](../../../../../../../docs/content/operators/specialist/merchant/README.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, near } from "../../../../helpers/scenario.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { dp, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { setRestriction } from "../../../../../dist/core/unit/capability/deployable/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { setup } from "./scenario.js";

test("A stunned merchant pays down to the DP floor and is forced off without partial payment or refund", () => {
    const { state, ref, card } = setup({ elite: 0, level: 1, skillLevel: 1 });
    const locked = update(
        state,
        ref,
        setRestriction("retreatRestrictions", { id: "test/lock", group: null, value: { allows: () => false } }),
    );
    let current = install(locked, ref, stun, effectInitial).state;
    current = dp.setMinContribution(current, player(current), {
        id: "test/debt",
        group: null,
        value: modifier({ addition: -2 }),
    });
    current = dp.modify(current, player(current), 1 - account(current).dp.balance);
    assert.equal(retreat(current, ref), current);
    current = advanceTo(current, 90);
    assert.equal(account(current).dp.balance, 1);
    current = step(current, []);
    assert.equal(account(current).dp.balance, -2);
    assert.ok(ref.get(current));
    current = advanceTo(current, 181);
    assert.equal(ref.get(current), undefined);
    assert.equal(account(current).dp.balance, -2);
    assert.equal(card.get(current).supply.cooldown, 750);
});

test("MER-X pays two DP when only the ordinary fee is affordable", () => {
    const { state, ref } = setup({ module: { id: "uniequip_002_lmlee", level: 1 } });
    const paid = advanceTo(dp.modify(state, player(state), 2 - account(state).dp.balance), 91);
    assert.equal(account(paid).dp.balance, 0);
    assert.ok(ref.get(paid));
});

test("MER-Y builds five independent attack stacks and redeployment restarts both cycles", () => {
    const { state, ref, card, parameters } = setup({
        skillIndex: 1,
        module: { id: "uniequip_003_lmlee", level: 1 },
    });
    const base = parameters.attributes.attack;
    const first = advanceTo(state, 91);
    near(resolveAttack(first, ref.get(first)), base * 1.04);
    const full = advanceTo(first, 541);
    near(resolveAttack(full, ref.get(full)), base * 1.2);
    const away = retreat(full, ref);
    assert.equal(account(away).dp.balance, account(full).dp.balance);
    const ready = advanceTo(away, away.tick + 751);
    const again = deployUnit(ready, {
        card,
        tilePosition: [2, 1],
        direction: "RIGHT",
        quote: null,
    });
    const early = advanceTo(again.state, ready.tick + 90);
    near(resolveAttack(early, again.value.get(early)), base);
    assert.equal(account(early).dp.balance, account(again.state).dp.balance);
    const billed = step(early, []);
    near(resolveAttack(billed, again.value.get(billed)), base * 1.04);
    assert.equal(account(billed).dp.balance, account(early).dp.balance - 5);
});
