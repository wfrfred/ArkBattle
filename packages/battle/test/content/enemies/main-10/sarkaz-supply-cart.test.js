// Contract: [Sarkaz Supply Cart](../../../../../../docs/content/enemies/main-10/sarkaz-supply-cart.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { near, target } from "../../../helpers/scenario.js";

test("supply carts count marked recipients by tier and inflict Necrosis before damage prevention", () => {
    const cart = spawnEnemy(battle(), "enemy_1224_dsuply", "WALK");
    const parent = spawnEnemy(cart.state, "enemy_1362_dfat", "WALK");
    const born = remove(parent.state, parent.ref, { reason: "DEATH", killer: null });
    const creation = all(born).find(unit => unit.definition.id === "enemy_1221_dzomg");
    const attack = state => resolveAttack(state, creation.ref.get(state));
    near(attack(born), 748);
    const ally = target(born, [5, 1], { side: { value: "ALLY" }, elemental: elemental(allyBursts) });
    let state = install(ally.state, ally.ref, blockOnce(), effectInitial).state;
    const carts = [cart.ref];
    for (let i = 1; i < 6; i++) {
        const cart = spawnEnemy(state, "enemy_1224_dsuply", "WALK");
        state = cart.state;
        carts.push(cart.ref);
    }
    const upgraded = spawnEnemy(state, "enemy_1224_dsuply_2", "WALK");
    near(attack(upgraded.state), 1088);
    const hit = deal(upgraded.state, createRequest({
        source: creation.ref, target: ally.ref, attackHit: "HIT", applyWay: "MELEE",
        parameters: { type: "PHYSICAL", attack: { power: 50 } },
    })).state;
    assert.equal(ally.ref.get(hit).vitality.health.hp, 10000);
    near(ally.ref.get(hit).elemental.ep.NECROSIS, 347.2);
    const five = remove(hit, carts[0], { reason: "EXIT" });
    near(attack(five), 1088);
    const four = install(five, carts[1], silence, effectInitial).state;
    near(attack(four), 1020);
});
