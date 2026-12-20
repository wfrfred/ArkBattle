// Contract: [饲育者](../../../../../../docs/content/enemies/act34side/nucleus-breeder.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { next } from "../../../../dist/core/battle/rng.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { near } from "../../../helpers/scenario.js";

const id = "enemy_1437_dsfull";
const death = { reason: "DEATH", killer: null };

test("the database can hatch a depositor, while the activity override delegates to the variant's second draw", () => {
    // Seed 8 draws 0.156, then 0.625 between the two conditional thresholds.
    const overwrittenData = { talentBlackboard: [{ key: "0.prob1", value: 0 }] };
    for (const [mother, options, expected] of [
        [id, {}, "enemy_1434_dsshel"],
        [id, { overwrittenData }, "enemy_1433_dsbasi"],
        [id + "_2", { overwrittenData }, "enemy_1436_dsdivi_2"],
    ]) {
        const parent = spawnEnemy(battle([], { rngState: 8 }), mother, "WALK", options);
        const hatched = remove(parent.state, parent.ref, death);
        assert.deepEqual(
            [...all(hatched)].map((u) => u.definition.id),
            [expected],
        );
    }
});

test("the choice is made at entry, then death alone releases one accelerated offspring on the parent's route", () => {
    const parent = spawnEnemy(battle([], { rngState: 5 }), id + "_2", "WALK");
    assert.deepEqual(
        [...all(parent.state)].map((u) => u.ref),
        [parent.ref],
    );
    const advanced = next(parent.state).state;
    assert.equal([...all(remove(advanced, parent.ref, { reason: "EXIT" }))].length, 0);
    const after = remove(advanced, parent.ref, death);
    const [child] = all(after);
    assert.equal(child.definition.id, "enemy_1433_dsbasi_2");
    assert.deepEqual(child.position, parent.ref.get(advanced).position);
    assert.deepEqual(child.route.main.plan, parent.ref.get(advanced).route.main.plan);
    near(
        resolve(child.definition.locomotion.speed, child.locomotion.speed, after, child),
        (1.6 * 3) / 30,
    );
});

test("a depositor cannot leave a shell on a route endpoint", () => {
    const map = battle().battlefield.map;
    const initial = battle([], {
        rngState: 7,
        map: { ...map, markers: [{ type: "END", position: [1, 1] }] },
    });
    const parent = spawnEnemy(initial, id, "WALK");
    const hatched = remove(parent.state, parent.ref, death);
    const [child] = all(hatched);
    assert.equal(child.definition.id, "enemy_1434_dsshel");
    assert.equal([...all(remove(hatched, child.ref, death))].length, 0);
});
