// Contract: [Sentry Protector](../../../../../../../docs/content/operators/defender/sentry-protector/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { damage } from "../../../../../dist/core/battle/targeting/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { camouflage, invisible } from "../../../../../dist/core/effects/visibility.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, chargeAndRequest, target } from "../../../../helpers/scenario.js";
import { setup, blockableTarget } from "./scenario.js";

test("Sentry Protector's single-target tracking attack prefers blocked targets outside its range", () => {
    const host = setup();
    const air = target(host.state, [4, 1], { layer: { type: "AIR" } });
    const blocked = blockableTarget(air.state, [1.35, 1]);
    let state = acquire(blocked.state, host.ref, blocked.ref);

    state = advanceUntil(state, s => s.events.some(e => e.type === "ACTION_RELEASED"), 50);
    assert.equal(projectiles.all(state).toArray().length, 1);
    assert.equal(blocked.ref.get(state).vitality.health.hp, 10000);

    state = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 30);
    assert.ok(blocked.ref.get(state).vitality.health.hp < 10000);
    assert.equal(air.ref.get(state).vitality.health.hp, 10000);
});

test("SPT-X reveals hidden air enemies only while the expanded range covers them", () => {
    const host = setup({ skillIndex: 1, module: { id: "uniequip_002_udflow", level: 1 } });
    const enemy = target(host.state, [5, 1], { layer: { type: "AIR" }, vitality: vitality(100000) });
    const initial = {
        source: enemy.ref, scopes: [], resistable: false, durable: false,
        expiration: { type: "INFINITE" }, enabled: true,
    };
    let state = install(enemy.state, enemy.ref, invisible, initial).state;
    state = install(state, enemy.ref, camouflage, initial).state;
    const allowed = s => damage(host.ref.get(s))(s)(enemy.ref.get(s));
    assert.equal(allowed(state), false);

    state = chargeAndRequest(state, host.ref, host.parameters.skill.sp.cost.default);
    state = advanceUntil(state, allowed, 15);

    state = advanceUntil(state, s => host.ref.get(s).skill.activation === null, 500);
    state = step(state, []);
    assert.equal(allowed(state), false);
});
