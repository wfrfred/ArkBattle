import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSandbox, player, sandboxOptions, startPaused } from "./sandbox-fixture.mjs";

test("frozen goods keep their places through expansion and restock, but a paid refresh thaws the entire shelf", async () => {
    const { openShop, purchase, refresh, restock, upgrade } = await loadSandbox("shop/session.ts");
    const initial = openShop(20261215, []);
    const bought = purchase(initial, 0, [], true);
    const expanded = upgrade({ ...bought, frozen: true });
    const [first, ...others] = initial.slots;
    const owned = [first.operatorId];
    const item = others.pop();
    assert.deepEqual(expanded.slots, [null, ...others, null, item]);

    const next = restock(expanded, owned);
    assert.equal(next.frozen, false);
    assert.deepEqual(next.slots.slice(1, 4), others);
    assert.equal(next.slots.at(-1), item);
    assert.ok(next.slots.every(offer => offer && offer.operatorId !== first.operatorId));

    const rerolled = refresh(expanded, owned);
    assert.deepEqual(rerolled, refresh({ ...expanded, frozen: false }, owned));
    assert.equal(rerolled.funds, initial.funds - first.price - initial.level.upgradePrice - 1);
    const broke = { ...expanded, funds: 0 };
    assert.equal(refresh(broke, owned), broke);
});

test("recruitment preserves the field, and only placed pieces deploy on opening", async () => {
    const { openShop, recruit, purchase, swapEquipment } = await loadSandbox("shop/session.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const owned = ["char_208_melan"];
    const original = await createSandboxScenario({ ...sandboxOptions, manual: false, squad: owned });
    const controller = new SandboxController(original, () => {});
    const first = controller.placements()[0];
    const shop = openShop(771524894, owned);
    const offer = shop.slots[0];
    assert.equal(purchase(shop, 0, owned, false), shop);
    const cart = purchase(shop, 0, owned, true);
    assert.equal(purchase(cart, 0, owned, true), cart);
    const next = await recruit(original, offer);
    controller.reset(next);
    assert.equal(controller.benchCards()[0].unitDefId, offer.operatorId);
    assert.equal(next.plan.squad.at(-1).selection.skillIndex, offer.skillIndex);
    assert.deepEqual(controller.placements()[0].tile, first.tile);

    const inventory = swapEquipment(purchase(cart, 4, owned, false), 0, 2);
    assert.equal(inventory.equipment[2], shop.slots[4]);
    startPaused(controller);
    const state = controller.currentState();
    assert.deepEqual(
        player(state).get(state).history.map(({ card }) => card.get(state).unitDefinition.id),
        owned,
    );
});
