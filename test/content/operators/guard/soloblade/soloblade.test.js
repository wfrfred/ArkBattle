// Contract: [Content](../../../../../docs/content/operators/guard/soloblade/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { setup, target, hp, hit } from "./scenario.js";

const moduleX = { id: "uniequip_002_utage", level: 1 };

test("Soloblade trait heals during damage output even when the target subsequently blocks, and excludes friendly targets", () => {
    const { state: initial, ref: host } = setup();
    const full = hp(initial, host);
    let state = hit(initial, host, 500).state;
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);
    const enemy = target(state);
    const shielded = effects.install(enemy.state, enemy.ref, blockOnce(), effectInitial);
    const blocked = hit(shielded.state, enemy.ref, 100, "PHYSICAL", host);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(hp(blocked.state, enemy.ref), 10000);
    assert.equal(hp(blocked.state, host), full - 500 + 70);
    const ally = target(blocked.state, "ALLY");
    state = hit(ally.state, ally.ref, 100, "PHYSICAL", host).state;
    assert.equal(hp(state, host), full - 500 + 70);
});

test("SBL-X shelter activates only below its health threshold and ends on recovery", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const full = hp(initial, host);
    let state = hit(initial, host, full / 2).state;
    state = step(state, []);
    const wounded = hit(state, host, 100, "ARTS");
    assert.equal(wounded.value.application.hpLoss, 100);
    state = step(wounded.state, []);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 75);
    state = vitality.increaseHp(state, host, 200).state;
    state = step(state, []);
    assert.equal(hit(state, host, 100, "ARTS").value.application.hpLoss, 100);
});
