import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSandbox, player, sandboxOptions, startPaused } from "./sandbox-fixture.mjs";

test("frozen goods keep their places through expansion and restock, but a paid refresh thaws the entire shelf", async () => {
    const { openShop, purchase, refresh, restock, upgrade } = await loadSandbox("shop/session.ts");
    const initial = openShop(20261215);
    const bought = purchase(initial, 0);
    const expanded = upgrade({ ...bought, frozen: true });
    const [first, ...others] = initial.slots;
    const item = others.pop();
    assert.deepEqual(expanded.slots, [null, ...others, null, item]);

    const next = restock(expanded);
    assert.equal(next.frozen, false);
    assert.deepEqual(next.slots.slice(1, 4), others);
    assert.equal(next.slots.at(-1), item);
    assert.ok(next.slots.every(offer => offer && offer !== first));

    const rerolled = refresh(expanded);
    assert.deepEqual(rerolled, refresh({ ...expanded, frozen: false }));
    assert.equal(rerolled.funds, initial.funds - first.price - initial.level.upgradePrice - 1);
    const broke = { ...expanded, funds: 0 };
    assert.equal(refresh(broke), broke);
});

test("the shop replaces the formation with paid recruits and their preset skills, leaving equipment in inventory", async () => {
    const { openShop, purchase, selection } = await loadSandbox("shop/session.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const initial = openShop(771524894);
    const first = purchase(initial, 0);
    const cart = purchase(purchase(first, 2), 4);
    assert.equal(purchase(cart, 0), cart);
    assert.deepEqual(cart.equipment, [initial.slots[4]]);

    const original = await createSandboxScenario({
        ...sandboxOptions, manual: false, squad: [first.recruits[0].operatorId],
    });
    const controller = new SandboxController(original, () => {});
    const next = await createSandboxScenario({ ...original.options, squad: cart.recruits.map(selection) });
    controller.reset(next, "AUTO");
    startPaused(controller);
    const state = controller.currentState();
    assert.deepEqual(
        player(state).get(state).history.map(({ card }) => card.get(state).unitDefinition.id).sort(),
        cart.recruits.map(offer => offer.operatorId).sort(),
    );
    assert.deepEqual(next.plan.squad.map(entry => entry.selection.skillIndex), cart.recruits.map(offer => offer.skillIndex));
});
