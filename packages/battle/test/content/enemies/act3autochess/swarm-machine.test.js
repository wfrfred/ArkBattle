// Contract: [量变之械](../../../../../../docs/content/enemies/act3autochess/swarm-machine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn, flood } from "../../../../dist/content/enemies/act3autochess/swarm-machine/summon.js";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { compileSpawnSchedule } from "../../../../dist/content/level/schedule.js";
import { updateTile } from "../../../../dist/core/battle/battlefield.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { get } from "../../../../dist/core/battlefield/map/map.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { all } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const children = state => all(state).filter(unit => unit.definition.id === "enemy_9028_acfncb").toArray();

async function arena(stage, leftCheckpoints) {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const { schedule, rngState } = compileSpawnSchedule(level, {
        actions: [], branches: ["left_acfncb", "right_acfncb"],
    }, createEnemyResolver(enemyDatabase), 7);
    if (leftCheckpoints) {
        const entry = schedule.branches.left_acfncb.phases[0].entries[0];
        entry.plan = { ...entry.plan, checkpoints: leftCheckpoints };
    }
    const parent = target(battle([], {
        rows: 6, columns: 17, schedule, rngState, lifePoints: { balance: 5, temporary: 0 },
    }), [8, 2]);
    return { state: parent.state, owner: parent.ref.get(parent.state) };
}

test("hits spawn at the victim, preserve both branch exits and cost life without waiting or counting", async () => {
    const { state, owner } = await arena("h07_08");
    const pair = spawn(spawn(state, owner, [1, 1]), owner, [15, 1]);
    assert.deepEqual(children(pair).map(unit => unit.position), [[1, 1], [15, 1]]);
    assert.deepEqual(children(pair).map(unit => unit.vitality.health.hp), [4500, 4500]);
    assert.deepEqual(pair.schedule.waiting.final, []);
    assert.deepEqual(children(advanceTo(pair, 29)).map(unit => unit.position), [[1, 1], [15, 1]]);
    const gone = advanceTo(pair, 140);
    assert.equal(children(gone).length, 0);
    assert.equal(gone.lifePoints.balance, 3);
    assert.equal(gone.statistics.finished, 0);
    assert.equal(children(spawn(battle(), owner, [1, 1])).length, 0);
});

test("the approach move stays outside the branch patrol loop", async () => {
    const patrol = { type: "MOVE", position: [3, 1], offset: [0, 0], randomizeOffset: false };
    const turn = { ...patrol, position: [4, 1] };
    const loop = { type: "GOTO", index: 0 };
    const { state, owner } = await arena("h07_08", [patrol, turn, loop]);
    const [child] = children(spawn(state, owner, [2, 1]));
    assert.deepEqual(child.route.main.plan.checkpoints.slice(1), [patrol, turn, { type: "GOTO", index: 1 }]);
    assert.equal(loop.index, 0);
});

test("flood uses four distinct neighbors, approaches the struck position before following the exit", async () => {
    const { state, owner } = await arena("h08_04_s");
    const wave = flood(state, owner, [12.25, 2]);
    assert.deepEqual(children(wave).map(unit => unit.position).sort(), [[11, 2], [12, 1], [12, 3], [13, 2]]);
    const east = children(wave).find(unit => unit.position[0] === 13);
    assert.equal(east.vitality.health.hp, 6000);
    assert.ok(east.ref.get(advanceTo(wave, 55)).position[0] < 13);
    assert.equal(children(flood(state, owner, [0, 0])).length, 2);
});

test("an unreachable high tile redirects the spawn and first move to a walkable landing", async () => {
    const { state, owner } = await arena("h07_08_s");
    const high = updateTile(state, [2, 1], {
        ...get(state.battlefield.map, [2, 1]).state,
        elevation: "HIGHLAND", passability: "FLY_ONLY", placement: "RANGED",
    });
    const landed = spawn(high, owner, [1.75, 1]);
    assert.deepEqual(children(landed)[0].position, [1, 1]);
    assert.equal(advanceTo(landed, 140).lifePoints.balance, 4);
    assert.equal(children(flood(high, owner, [3, 1])).length, 3);
});

test("the first output doubles after defense and is spent even if blocked or silenced", async () => {
    const { state, owner } = await arena("h08_04");
    const guard = target(state, [4, 2], {
        side: { value: "ALLY" },
        vitality: vitality(10000, { defense: attribute(100) }),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const start = spawn(guard.state, owner, [4, 2]);
    const hp = state => guard.ref.get(state).vitality.health.hp;
    assert.equal(hp(advanceTo(start, 52)), 10000);
    assert.equal(hp(advanceTo(start, 55)), 8980);
    assert.equal(hp(advanceTo(start, 132)), 8470);
    const shield = install(start, guard.ref, blockOnce(), effectInitial);
    assert.equal(hp(advanceTo(shield.state, 132)), 9490);
    const muted = install(start, children(start)[0].ref, silence, {
        ...effectInitial, expiration: { type: "DEADLINE", tick: 80 },
    });
    assert.equal(hp(advanceTo(muted.state, 55)), 9490);
    assert.equal(hp(advanceTo(muted.state, 132)), 8980);
});
