// Contract: [Mutant Sand Beast](../../../../../../docs/content/enemies/act17d0/mutant-sand-beast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTerrainEffect } from "../../../../dist/content/terrain/controller.js";
import { hole } from "../../../../dist/content/terrain/definition.js";
import { create } from "../../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../../dist/core/battlefield/map/tiles.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { all, remove, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { battleEffectInitial, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

const death = { reason: "DEATH", killer: null };

test("a sand beast splits after six ticks at its route progress unless silenced at death", () => {
    const beast = spawnEnemy(battle([], { lifePoints: { balance: 3, temporary: 0 } }), "enemy_1131_sbeast", "WALK");
    const main = beast.ref.get(beast.state).route.main;
    const midway = update(
        beast.state,
        beast.ref,
        reassign(
            main.ref,
            {
                ...main.plan,
                checkpoints: [
                    { type: "MOVE", position: [0, 1], offset: [0, 0], randomizeOffset: false },
                    { type: "WAIT", anchor: "BATTLE", tick: 90, timer: null },
                ],
            },
            1,
        ),
    );
    const muted = install(midway, beast.ref, silence, effectInitial).state;
    assert.equal(all(advanceTo(remove(muted, beast.ref, death), 7)).toArray().length, 0);
    const before = advanceTo(remove(midway, beast.ref, death), 6);
    assert.equal(all(before).toArray().length, 0);
    const born = advanceTo(before, 7);
    const children = all(born).toArray();
    assert.equal(children.length, 2);
    for (const child of children) {
        assert.equal(child.definition.id, "enemy_1137_plasm");
        assert.equal(child.route.main.current.type, "WAIT");
        assert.ok(child.position.every((x) => Math.abs(x - 1) <= 0.2));
        assert.ok(born.schedule.waiting.wave.includes(child.ref));
    }
    const escaped = remove(born, children[0].ref, { reason: "EXIT" });
    assert.equal(escaped.lifePoints.balance, 2);
    assert.equal(escaped.statistics.finished, 0);
});

test("falling into a hole suppresses the alpha sand beast's split", () => {
    const map = battle().battlefield.map;
    const tiles = map.tiles
        .values()
        .toArray()
        .reduce(
            (tiles, tile, index) =>
                tiles.add(
                    index === map.columns + 1
                        ? create({ terrain: hole.create({}), initial: tile.state })
                        : tile,
                ),
            Tiles.empty(),
        );
    const ordinary = spawnEnemy(battle([], { map: { ...map, tiles } }), "enemy_1131_sbeast_2", "WALK");
    const killed = remove(ordinary.state, ordinary.ref, death);
    assert.equal(all(advanceTo(killed, 8)).toArray().length, 2);
    const initial = battle([], {
        map: { ...map, tiles },
        initialEffects: [{ definition: createTerrainEffect(hole, null), ...battleEffectInitial }],
    });
    const beast = spawnEnemy(initial, "enemy_1131_sbeast_2", "WALK");
    assert.equal(all(advanceTo(beast.state, 8)).toArray().length, 0);
});
