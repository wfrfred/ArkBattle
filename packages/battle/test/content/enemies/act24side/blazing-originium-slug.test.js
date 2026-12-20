// Contract: [Blazing Originium Slug](../../../../../../docs/content/enemies/act24side/blazing-originium-slug.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { setAttackContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceUntil, target } from "../../../helpers/scenario.js";

test("the slug's tracking shot resolves Arts then Burn with live attack or the launch fallback", () => {
    const guard = target(battle(), [2.5, 1], {
        side: { value: "ALLY" },
        vitality: vitality(1000, { resistance: attribute(50) }),
        elemental: elemental(allyBursts),
    });
    const slug = spawnEnemy(guard.state, "enemy_1305_mhslim", "WALK");
    const launch = advanceUntil(slug.state, s => projectiles.all(s).some(
        shot => shot.definition.id === "projectile_enemy_mhslim",
    ), 25);
    assert.equal(guard.ref.get(launch).elemental.ep.BURN, 1000);
    const boosted = update(launch, slug.ref, setAttackContribution({
        id: "test/in-flight", group: null, value: [modifier({ addition: 30 })],
    }));
    const departed = remove(boosted, slug.ref, { reason: "RETREAT" });
    for (const [state, power] of [[boosted, 80], [departed, 50]]) {
        const hit = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 15);
        assert.equal(guard.ref.get(hit).vitality.health.hp, 1000 - power / 2);
        assert.equal(guard.ref.get(hit).elemental.ep.BURN, 1000 - power);
        assert.deepEqual(hit.events.filter(e => e.type === "DAMAGE" || e.type === "ELEMENTAL_INJURY")
            .map(e => e.damageType ?? e.elementType), ["ARTS", "BURN"]);
    }
});
