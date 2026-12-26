// Contract: [鸿雪与打字机](../../../../../../../docs/content/operators/sniper/heavyshooter/pozemka.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { create } from "../../../../../dist/content/operators/sniper/heavyshooter/pozemka/unit.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { damageBlockOnce } from "../../../../../dist/core/effects/protection/index.js";
import { all, isInHand, supply } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import {
    resolveAttack,
    setHitRateContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { deploy, evade, loss, setup, x, y } from "./scenario.js";

test("Pozemka skips the opening on consecutive attacks and only her own releases charge S1", () => {
    const host = setup(0);
    const token = deploy(host.state, host.machine, [6, 1], "UP");
    const enemy = target(token.state, [4, 2]);
    const other = target(enemy.state, [6, 4]);
    const released = (state) =>
        state.events.some((e) => e.type === "ACTION_RELEASED" && e.execution.host === host.ref);
    const first = advanceUntil(other.state, released, 20);
    const second = advanceUntil(first, released, 48);
    assert.equal(first.tick - 1, 15);
    assert.equal(second.tick - 1, 52);
    assert.equal(host.ref.get(second).skill.sp.value, 2);
});

test("S1 synchronizes a late Typewriter and rolls each shooter's critical separately", () => {
    const host = setup(0);
    let state = skills.modify(host.state, host.ref, 20, false).state;
    state = advanceUntil(state, (s) => host.ref.get(s).skill.activation !== null, 16);
    const token = deploy(state, host.machine, [6, 1], "UP");
    const enemy = target(token.state, [4, 2]);
    const other = target(enemy.state, [6, 4]);
    state = advanceTo(other.state, state.tick + 15);
    near(loss(state, enemy.ref), host.parameters.attributes.attack * 1.6);
    near(loss(state, other.ref), 866 * 1.6 * 2.25);
});

test("S2 requires a personal target, then sends independent single-projectile triples at cast start", () => {
    const host = setup(1, y);
    const token = deploy(host.state, host.machine, [6, 1], "UP");
    assert.equal(account(token.state).slot.used, 1);
    assert.equal(account(host.state).dp.balance - account(token.state).dp.balance, 5);
    const other = target(token.state, [6, 4]);
    assert.equal(skills.request(other.state, host.ref.get(other.state).skill.ref).value, false);
    const main = target(other.state, [4, 2]);
    const miss = update(
        evade(main),
        host.ref,
        setHitRateContribution("PHYSICAL", {
            id: "miss",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    const cast = skills.request(miss, host.ref.get(miss).skill.ref);
    assert.ok(cast.value);
    const early = advanceTo(cast.state, 14);
    near(loss(early, other.ref), 3 * (866 + 70) * 2.3);
    assert.equal(loss(early, main.ref), 0);
    const hit = advanceUntil(early, (s) => loss(s, main.ref) > 0, 12);
    near(loss(hit, main.ref), 2 * host.parameters.attributes.attack * 2.3 * 1.05);
});

test("S2 works without the device and its passive redeploy discount lasts until next placement", () => {
    const host = setup(1);
    const initial = host.machine.get(host.initial);
    assert.equal(initial.supply.stock, 1);
    assert.equal(isInHand(host.initial, initial), false);
    const token = deploy(host.state, host.machine, [6, 1], "UP");
    const state = retreat(token.state, token.ref);
    assert.equal(host.machine.get(state).supply.cooldown, 600);
    const enemy = target(state, [4, 2]);
    const shield = install(enemy.state, enemy.ref, damageBlockOnce(), {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    });
    const cast = skills.request(shield.state, host.ref.get(shield.state).skill.ref);
    near(loss(advanceTo(cast.state, 26), enemy.ref), 2 * host.parameters.attributes.attack * 2.3);
    const next = deploy(advanceTo(state, 600), host.machine, [6, 2], "LEFT");
    assert.equal(supply.resolveCooldown(host.machine.get(next.state)), 1200);
});

test("X upgrades the diagonal device's first hit, with lasting non-stacking defense reduction", () => {
    const host = setup(1, x, 5);
    const token = deploy(host.state, host.machine, [3, 3], "UP");
    const enemy = target(token.state, [3, 5], {
        vitality: vitality(10000, { defense: attribute(400) }),
    });
    const main = target(enemy.state, [4, 2]);
    const cast = skills.request(main.state, host.ref.get(main.state).skill.ref);
    const hit = advanceUntil(cast.state, (s) => loss(s, enemy.ref) > 0, 12);
    near(loss(hit, enemy.ref), 3 * (866 * 2.3 - 400 * 0.65));
    const state = retreat(hit, token.ref);
    near(resolveDefense(state, enemy.ref.get(state)), 260);
    const expired = advanceTo(state, state.tick + 150);
    near(resolveDefense(expired, enemy.ref.get(expired)), 400);
});

test("Two owners link only their own Typewriter and the near and far debuffs coexist", () => {
    const host = setup(0);
    const second = placeOperator(host.state, create(host.parameters), [5, 2]);
    const secondCard = all(second.state, player(second.state)).find(
        (card) => card.ref !== host.machine && card.ref !== host.card,
    );
    const close = deploy(second.state, host.machine, [3, 2], "UP");
    const distant = deploy(close.state, secondCard.ref, [3, 3], "UP");
    const enemy = target(distant.state, [3, 5], {
        vitality: vitality(10000, { defense: attribute(400) }),
    });
    const charged = skills.modify(enemy.state, host.ref, 20, false).state;
    const state = advanceTo(charged, 17);
    near(resolveAttack(state, close.ref.get(state)), 866 * 1.6);
    near(resolveAttack(state, distant.ref.get(state)), 866);
    near(resolveDefense(state, enemy.ref.get(state)), 400 * 0.77 * 0.82);
});

test("ARC-Y does not transfer dodge immunity to Typewriter and a missed shot still lowers defense", () => {
    const host = setup(0, y);
    const token = deploy(host.state, host.machine, [5, 1], "UP");
    const enemy = target(token.state, [5, 2], {
        vitality: vitality(10000, { defense: attribute(400) }),
    });
    const state = advanceTo(evade(enemy), 9);
    assert.equal(loss(state, enemy.ref), 0);
    near(resolveDefense(state, enemy.ref.get(state)), 400 * 0.82);
});

test("S3 gives only Pozemka a conditional scale, and a late Typewriter returns to ordinary range before expiry", () => {
    const host = setup(2, y);
    const cast = chargeAndRequest(host.state, host.ref, 35);
    const token = deploy(advanceTo(cast, 300), host.machine, [6, 1], "UP");
    const side = target(token.state, [4, 3]);
    const far = target(side.state, [6, 5]);
    const state = advanceTo(far.state, 320);
    near(loss(state, side.ref), host.parameters.attributes.attack * 2);
    near(loss(state, far.ref), resolveAttack(state, token.ref.get(state)) * 2.55);
    assert.equal(resolveBaseInterval(token.ref.get(state)), 30);
    const front = target(token.state, [4, 2]);
    near(
        loss(advanceTo(front.state, 320), front.ref),
        host.parameters.attributes.attack * 2.55 * 1.05,
    );
    const normal = advanceTo(token.state, 922);
    assert.equal(resolveBaseInterval(token.ref.get(normal)), 48);
    const outside = target(normal, [6, 5]);
    const after = advanceTo(outside.state, 1000);
    assert.equal(loss(after, outside.ref), 0);
    assert.ok(token.ref.get(after));
    const expired = advanceTo(after, 1050);
    assert.equal(token.ref.get(expired), undefined);
    assert.equal(host.machine.get(expired).supply.cooldown, 1200);
});
