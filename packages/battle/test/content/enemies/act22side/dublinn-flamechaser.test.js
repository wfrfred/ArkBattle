// Contract: [Dublinn Flamechaser](../../../../../../docs/content/enemies/act22side/dublinn-flamechaser.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import * as targeting from "../../../../dist/core/battle/targeting/index.js";
import { remove, setHook, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

const guard = {
    side: { value: "ALLY" },
    blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
};

function hit(state, ref, power = 9000) {
    return damage(state, {
        source: null,
        target: ref,
        attackHit: null,
        parameters: parameters(power, "TRUE"),
    });
}

test("A Flamechaser releases its blocker, ignores hits during Start and can die on the fifth ember hit", () => {
    const enemy = spawnEnemy(battle(), "enemy_1288_duskls", "WALK", { destination: null });
    const ally = target(enemy.state, [1, 1], guard);
    const engaged = advanceTo(ally.state, 5);
    assert.ok(enemy.ref.get(engaged).blockable.relation);
    const ember = hit(engaged, enemy.ref).state;
    assert.equal(enemy.ref.get(ember).blockable.relation, null);
    assert.equal(hit(ember, enemy.ref).value.type, "REJECTED");
    let state = advanceTo(ember, 65);
    assert.equal(ally.ref.get(state).vitality.health.hp, 10000);
    for (let n = 0; n < 4; n++) {
        state = hit(state, enemy.ref).state;
    }
    assert.equal(enemy.ref.get(state).vitality.health.hp, 1);
    assert.equal(hit(state, enemy.ref).value.killed, true);
});

test("A Flamechaser regains concealment after release and still counts hits during rebirth release", () => {
    const enemy = spawnEnemy(battle(), "enemy_1288_duskls_2", "WALK", { destination: null });
    const observer = target(enemy.state, [4, 1], { side: { value: "ALLY" } });
    const visible = (state) =>
        targeting.damage(observer.ref.get(state))(state)(enemy.ref.get(state));
    const hidden = advanceTo(hit(observer.state, enemy.ref).state, 31);
    assert.equal(visible(hidden), false);
    const ally = target(hidden, [1, 1], guard);
    const blocked = advanceTo(ally.state, 35);
    assert.equal(visible(blocked), true);
    const released = remove(blocked, ally.ref, { reason: "RETREAT" });
    assert.equal(visible(advanceTo(released, 125)), true);
    const concealed = advanceTo(released, 126);
    assert.equal(visible(concealed), false);
    assert.equal(visible(advanceTo(concealed, 301)), true);

    let remaining;
    const held = update(
        blocked,
        ally.ref,
        setHook(blocker.released, {
            id: "test/release-hit",
            priority: 0,
            accepts: (state) => state.tick === 300,
            invoke(state, { relation }) {
                const result = hit(state, relation.blocked, 100);
                remaining = result.value.application.after.hp;
                return { state: result.state, value: undefined };
            },
        }),
    );
    const back = advanceTo(held, 301);
    assert.equal(remaining, 4);
    assert.equal(enemy.ref.get(back).vitality.health.hp, 6000);
    assert.equal(enemy.ref.get(hit(back, enemy.ref).state).vitality.health.hp, 5);
});
