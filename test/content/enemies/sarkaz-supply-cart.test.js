// Contract: [Sarkaz Supply Cart](../../../docs/content/enemies/sarkaz-supply-cart.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../dist/core/effect/index.js";
import { silence } from "../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../dist/core/effects/elemental/index.js";
import { resolveAttack } from "../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../dist/core/unit/index.js";
import { attribute, elemental } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../helpers/effect.js";
import { spawnEnemy } from "../../helpers/enemy.js";
import { target } from "../../helpers/scenario.js";

test("supply carts count marked recipients by tier and inflict Necrosis before damage prevention", () => {
    const creation = target(battle(), [6, 1], { offense: { attack: attribute(100) } });
    const mark = { id: "enemy_bloodsucker_mark", group: null, initialize: () => ({}) };
    const marked = install(creation.state, creation.ref, mark, effectInitial).state;
    const ally = target(marked, [5, 1], { side: { value: "ALLY" }, elemental: elemental(allyBursts) });
    let state = install(ally.state, ally.ref, blockOnce(), effectInitial).state;
    const carts = [];
    for (let i = 0; i < 6; i++) {
        const cart = spawnEnemy(state, "enemy_1224_dsuply", "WALK");
        state = cart.state;
        carts.push(cart.ref);
    }
    const upgraded = spawnEnemy(state, "enemy_1224_dsuply_2", "WALK");
    const attack = state => resolveAttack(state, creation.ref.get(state));
    assert.equal(attack(upgraded.state), 160);
    const hit = deal(upgraded.state, createRequest({
        source: creation.ref, target: ally.ref, attackHit: "HIT", applyWay: "MELEE",
        parameters: { type: "PHYSICAL", attack: { power: 50 } },
    })).state;
    assert.equal(ally.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(hit).elemental.ep.NECROSIS, 904);
    const five = remove(hit, carts[0], { reason: "EXIT" });
    assert.equal(attack(five), 160);
    const four = install(five, carts[1], silence, effectInitial).state;
    assert.equal(attack(four), 150);
});
