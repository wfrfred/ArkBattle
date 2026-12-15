import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "arkbattle/core/hook.js";
import * as units from "arkbattle/core/unit/index.js";
import { buildPreviewRanges, projectBattleSnapshot, projectRangeTiles } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";

test("projection derives visual roles from independent profession and rank, not side", () => {
    let state = battle();
    const cases = [
        [{ side: { value: "ALLY" }, rank: { value: "BOSS" } }, "ALLY", "ENEMY", null, "BOSS"],
        [{ side: { value: "ENEMY" }, profession: { base: "TOKEN", sub: null, extra: [] } }, "ENEMY", "SUMMON", null, null],
        [{ side: { value: "ENEMY" }, profession: { base: "TRAP", sub: null, extra: [] } }, "ENEMY", "DEVICE", null, null],
        [{ side: { value: "NEUTRAL" }, profession: { base: "GUARD", sub: "LORD", extra: [] } }, "NEUTRAL", "OPERATOR", "GUARD", null],
        [{ side: { value: "ENEMY" } }, "ENEMY", "OTHER", null, null],
    ];
    for (const [definition, side, role, profession, rank] of cases) {
        const initialized = units.initialize(state, {
            definition: { id: `visual/${role}`, hooks: Hooks.empty(), ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, initialized.value);
        const projected = projectBattleSnapshot(state, (id) => id).units.find(unit => unit.id === initialized.value.ref.id);
        assert.deepEqual([projected.side, projected.role, projected.profession, projected.rank], [side, role, profession, rank]);
    }
});

test("projectRangeTiles rotates RIGHT-facing offsets cleanly and clamps to map bounds", () => {
    const map = battle([], { rows: 4, columns: 8 }).battlefield.map;
    const relative = [
        [0, 0],
        [1, 0],
    ];

    assert.deepEqual(projectRangeTiles(map, [2, 2], relative, "UP"), [
        [2, 2],
        [2, 3],
    ]);
    assert.deepEqual(projectRangeTiles(map, [0, 0], relative, "LEFT"), [[0, 0]]);

    const allDirs = buildPreviewRanges(map, [5, 2], relative);
    assert.deepEqual(allDirs.RIGHT, [
        [5, 2],
        [6, 2],
    ]);
    assert.deepEqual(allDirs.DOWN, [
        [5, 2],
        [5, 1],
    ]);
});
