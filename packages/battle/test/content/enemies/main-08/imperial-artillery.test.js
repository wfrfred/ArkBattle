// Contract: [Imperial Artillery](../../../../../../docs/content/enemies/main-08/imperial-artillery.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { step } from "../../../../dist/core/battle/index.js";
import { receiving } from "../../../../dist/core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { install } from "../../../../dist/core/effect/index.js";
import { camouflage } from "../../../../dist/core/effects/visibility.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { setAttackContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, setHook, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

const ally = { side: { value: "ALLY" } };
const hp = (state, unit) => unit.get(state).vitality.health.hp;

function setup() {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1112_emppnt", level: 0, overwrittenData: null,
    });
    const primary = target(battle(), [1, 0], ally);
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const drone = spawn(primary.state, definition, plan.startPosition, {
        locomotion: { mode: "FLY" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    return { state: drone.state, drone: drone.ref, primary: primary.ref };
}

function launch(state) {
    return advanceUntil(state, battle => projectiles.all(battle).some(
        shot => shot.definition.id === "projectile_enemy_emppnt",
    ), 20);
}

test("the shell hits current ground and air hitboxes three seconds after fixing the release position", () => {
    const { state, drone, primary } = setup();
    const fired = launch(update(step(state, []), primary, setPosition([2.5, 1])));
    const moved = update(fired, primary, setPosition([1, 0]));
    const ground = target(remove(moved, drone, { reason: "RETREAT" }), [3.75, 1], ally);
    const air = target(ground.state, [2.5, 1], { ...ally, layer: { type: "AIR" } });
    const hidden = install(air.state, air.ref, camouflage, effectInitial);
    const outside = target(hidden.state, [3.85, 1], ally);
    const before = advanceTo(outside.state, fired.tick + 89);
    assert.equal(hp(before, ground.ref), 10000);
    const impact = step(before, []);
    assert.equal(hp(impact, ground.ref), 9000);
    assert.equal(hp(impact, air.ref), 9000);
    assert.equal(hp(impact, outside.ref), 10000);
    assert.equal(hp(impact, primary), 10000);
});

test("the shell uses cached attack without a damage source and credits only a live drone", () => {
    const { state, drone, primary } = setup();
    const fired = launch(state);
    const boosted = update(fired, drone, setAttackContribution({
        id: "test/after-launch", group: null, value: [modifier({ addition: 500 })],
    }));
    const requests = [];
    const observed = update(boosted, primary, setHook(receiving, {
        id: "test/shell", priority: 0,
        invoke(state, { request }, value) {
            requests.push([request.source, request.killer]);
            return { state, value };
        },
    }));
    const departed = remove(observed, drone, { reason: "RETREAT" });
    for (const branch of [observed, departed]) {
        assert.equal(hp(advanceTo(branch, fired.tick + 90), primary), 9000);
    }
    assert.deepEqual(requests, [[null, drone], [null, null]]);
});
