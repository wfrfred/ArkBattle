// Contract: [Meal Terminal](../../../../../../docs/content/enemies/main-15/meal-terminal.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { all, remove, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near } from "../../../helpers/scenario.js";

const assistants = (state) =>
    all(state)
        .filter((unit) => unit.definition.id === "enemy_10073_mpcar")
        .toArray();

test("Spawn leaves the terminal waiting while its assistant follows the remaining movement and visibility checkpoints", () => {
    const terminal = spawnEnemy(battle(), "enemy_10077_mpbarr", "WALK");
    const main = terminal.ref.get(terminal.state).route.main;
    const waiting = update(
        terminal.state,
        terminal.ref,
        reassign(main.ref, {
            ...main.plan,
            checkpoints: [
                { type: "WAIT", anchor: "BATTLE", tick: 900, timer: null },
                { type: "MOVE", position: [3, 1], offset: [0, 0], randomizeOffset: false },
                { type: "DISAPPEAR" },
                { type: "APPEAR", position: [4, 1], offset: [0, 0] },
                { type: "WAIT", anchor: "BATTLE", tick: 1000, timer: null },
            ],
        }),
    );
    const before = advanceTo(waiting, 117);
    assert.equal(assistants(before).length, 0);
    const released = advanceTo(before, 118);
    const [assistant] = assistants(released);
    assert.equal(terminal.ref.get(released).route.main.current.type, "WAIT");
    assert.deepEqual(
        assistant.route.main.plan.checkpoints.map((cp) => cp.type),
        ["MOVE", "DISAPPEAR", "APPEAR"],
    );
    near(assistant.position[1], 0.95, 0.002);
    assert.ok(released.schedule.waiting.wave.includes(assistant.ref));
    assert.equal(assistants(advanceTo(released, 342)).length, 1);
    assert.equal(assistants(advanceTo(released, 343)).length, 2);
});

test("silence bars Spawn and losing the caster during windup leaves no assistant", () => {
    const terminal = spawnEnemy(battle(), "enemy_10077_mpbarr", "WALK", { destination: null });
    const muted = install(terminal.state, terminal.ref, silence, effectInitial).state;
    assert.equal(assistants(advanceTo(muted, 120)).length, 0);
    const dead = remove(advanceTo(terminal.state, 112), terminal.ref, {
        reason: "DEATH",
        killer: null,
    });
    assert.equal(assistants(advanceTo(dead, 120)).length, 0);
});
