// Contract: [Sarkaz Bloodline Chain Caster](../../../../../../docs/content/enemies/main-10/sarkaz-bloodline-chain-caster.md).
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target, near } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("the arriving chain chooses the nearest surviving root, attenuates and stops after four distinct hits", () => {
    const caster = spawnEnemy(battle(), "enemy_1225_dkmage", "WALK", {
        destination: null,
        overwrittenData: {
            talentBlackboard: [
                { key: "epdamage.attack@chain.atk_scale", value: 0.6, valueStr: null },
            ],
        },
    });
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const first = target(caster.state, [2.9, 1], ally);
    const released = advanceTo(first.state, 39);
    let state = remove(released, first.ref, { reason: "RETREAT" });
    const units = [];
    for (let i = 0; i < 5; i++) {
        const next = target(state, [2.8 + i * 1.1, 1], ally);
        state = next.state;
        units.push(next.ref);
    }
    state = advanceTo(state, 55);
    for (const [i, unit] of units.entries()) {
        const expected = i < 4 ? 420 * 0.6 ** i : 0;
        near(unit.get(state).vitality.health.hp, 10000 - expected);
        near(unit.get(state).elemental.ep.NECROSIS, 1000 - expected * 0.3);
    }
});

test("interrupting a caster in flight removes its outstanding chain", () => {
    const caster = spawnEnemy(battle(), "enemy_1225_dkmage_2", "WALK", { destination: null });
    const ally = target(caster.state, [3, 1], { side: { value: "ALLY" } });
    const dead = remove(advanceTo(ally.state, 39), caster.ref, { reason: "DEATH", killer: null });
    assert.equal(ally.ref.get(advanceTo(dead, 55)).vitality.health.hp, 10000);
});
