// Contract: [Artilleryman](../../../../../../../docs/content/operators/sniper/artilleryman/README.md#分支验收).
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove } from "../../../../../dist/core/unit/index.js";
import { setup, enemy, hit, launched, setupW, x, block } from "./scenario.js";
import { near, target } from "../../../../helpers/scenario.js";

const moduleY = { id: "uniequip_002_meteo", level: 3 };

test("Meteorite's ordinary projectile retains cached ATK but loses module penetration after retreat", () => {
    const host = setup({ module: moduleY }, 8);
    const target = enemy(host.state, [4, 1], "GROUND", 0, 500);
    const { state } = launched(target.state, "projectile_meteo");
    const base = host.parameters.attributes.attack * (1 + host.parameters.talent.attack);
    const inField = hit(state);
    const withdrawn = hit(remove(state, host.ref, { reason: "RETREAT" }));
    const amount = (result) => result.events.find((e) => e.type === "DAMAGE").amount;
    assert.ok(Math.abs(amount(inField) - (base - 400)) < 1e-6);
    assert.ok(Math.abs(amount(withdrawn) - (base - 500)) < 1e-6);
    assert.equal(target.ref.get(withdrawn).vitality.health.hp, 10000 - amount(withdrawn));
});

test("ART-X checks each splash recipient's block relation at impact", () => {
    const w = setupW(0, x);
    const held = target(w.state, [3, 1], { blockable: { volume: 1, restrictions: [] } });
    const free = target(held.state, [3.6, 1]);
    const shot = launched(free.state, "projectile_chr_cqbw");
    const state = hit(block(shot.state, held.ref));
    near(held.ref.get(state).vitality.health.hp, 10000 - w.attack * 1.1);
    near(free.ref.get(state).vitality.health.hp, 10000 - w.attack);
});
