// Contract: [Nethersea Swarmcaller](../../../../../../docs/content/enemies/act17side/nethersea-swarmcaller.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("each contact times its own pulse and neural injury precedes HP shielding", () => {
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const first = target(battle(), [2, 1], ally);
    const swarm = spawnEnemy(first.state, "enemy_1234_dsubrl", "WALK", { destination: null });
    const shielded = install(swarm.state, first.ref, blockOnce(), effectInitial).state;
    const late = target(advanceTo(shielded, 12), [1, 2], ally);
    const pulse = advanceTo(late.state, 30);
    assert.equal(first.ref.get(pulse).vitality.health.hp, 10000);
    assert.equal(first.ref.get(pulse).elemental.ep.NEURAL, 993);
    assert.equal(late.ref.get(pulse).elemental.ep.NEURAL, 1000);
    const next = advanceUntil(pulse, (s) => late.ref.get(s).elemental.ep.NEURAL < 1000, 15);
    assert.equal(late.ref.get(next).vitality.health.hp, 9860);
    const ended = advanceTo(remove(next, swarm.ref, { reason: "RETREAT" }), 90);
    assert.equal(first.ref.get(ended).elemental.ep.NEURAL, 993);
});
