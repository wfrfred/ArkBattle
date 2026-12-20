// Contract: [sea-skimmer](../../../../../../docs/content/enemies/rogue-2/sea-skimmer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { groundBound, isStunned, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveType } from "../../../../dist/core/unit/capability/layer/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const id = "enemy_2025_syufo";
const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };

test("flight uses a ground-only ranged shot with erosion, then grounding removes ranged combat", () => {
    const air = target(battle(), [2, 1], { ...ally, layer: { type: "AIR" } });
    const ground = target(air.state, [3, 1], ally);
    const skimmer = spawnEnemy(ground.state, id, "WALK", { destination: null });
    assert.equal(resolveType(skimmer.ref.get(skimmer.state)), "AIR");
    const hit = advanceUntil(skimmer.state, s => ground.ref.get(s).elemental.ep.EROSION < 1000, 50);
    assert.equal(ground.ref.get(hit).elemental.ep.EROSION, 750);
    assert.equal(ground.ref.get(hit).vitality.health.hp, 9500);
    const landed = install(hit, skimmer.ref, groundBound, { ...effectInitial, expiration: duration(2) }).state;
    assert.ok(isStunned(landed, skimmer.ref));
    const later = advanceTo(landed, 200);
    assert.equal(resolveType(skimmer.ref.get(later)), "GROUND");
    assert.equal(ground.ref.get(later).vitality.health.hp, 9500);
});

test("a brief stun permanently allows blocking and erosion melee", () => {
    const guard = target(battle(), [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const skimmer = spawnEnemy(guard.state, id, "WALK");
    const flying = advanceTo(skimmer.state, 2);
    assert.equal(skimmer.ref.get(flying).blockable.relation, null);
    const landed = install(flying, skimmer.ref, stun, { ...effectInitial, expiration: duration(1) }).state;
    const hit = advanceUntil(landed, s => guard.ref.get(s).elemental.ep.EROSION < 1000, 80);
    assert.equal(skimmer.ref.get(hit).blockable.relation.blocker, guard.ref);
    assert.equal(guard.ref.get(hit).elemental.ep.EROSION, 750);
});
