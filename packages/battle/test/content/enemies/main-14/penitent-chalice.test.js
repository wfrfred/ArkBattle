// Contract: [Penitent Chalice](../../../../../../docs/content/enemies/main-14/penitent-chalice.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal, sourceFormula, targetFormula } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { disappear } from "../../../../dist/core/unit/capability/presence/index.js";
import { setHook, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("only one chalice takes the actual difference after physical protection and before HP loss", () => {
    const guard = spawnEnemy(battle(), "enemy_10196_ubba", "WALK");
    const first = spawnEnemy(guard.state, "enemy_1430_lrrook", "FLY");
    const second = spawnEnemy(first.state, "enemy_1430_lrrook", "FLY");
    const hit = (state, type, power) => deal(state, createRequest({
        source: null, target: guard.ref, applyWay: "NONE", attackHit: null,
        parameters: { type, attack: { power } },
    })).state;
    const checked = update(second.state, first.ref, setHook(sourceFormula, {
        id: "test/no-source-formula", priority: 0,
        invoke() { assert.fail("transfer must skip the source formula"); },
    }));
    const observed = update(checked, first.ref, setHook(targetFormula, {
        id: "test/check-source", priority: 0,
        invoke(state, { request, source }, value) {
            assert.equal(source, first.ref);
            assert.equal(request.hitRecovery, false);
            assert.equal(value.type, "TRUE");
            return { state, value };
        },
    }));
    const shared = hit(observed, "PHYSICAL", 5000);
    assert.equal(guard.ref.get(shared).vitality.health.hp, 15000 - 150);
    assert.equal(first.ref.get(shared).vitality.health.hp, 100000 - 2850);
    assert.equal(second.ref.get(shared).vitality.health.hp, 100000);
    const absent = advanceTo(update(shared, first.ref, disappear()), 1);
    const transferred = hit(absent, "TRUE", 2000);
    assert.equal(second.ref.get(transferred).vitality.health.hp, 100000 - 1900);
    assert.equal(guard.ref.get(transferred).vitality.health.hp, 15000 - 250);
});
