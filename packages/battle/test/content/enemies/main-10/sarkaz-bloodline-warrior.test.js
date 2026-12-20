// Contract: [Sarkaz Bloodline Warrior](../../../../../../docs/content/enemies/main-10/sarkaz-bloodline-warrior.md).
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target, near } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("a silenced leader leaves a new Merciful Touch on its route only after death and the delay", () => {
    const leader = spawnEnemy(battle(), "enemy_1222_dpvt_2", "WALK");
    const state = install(advanceTo(leader.state, 20), leader.ref, silence, effectInitial).state;
    const position = leader.ref.get(state).position;
    const exited = advanceTo(remove(state, leader.ref, { reason: "EXIT" }), 52);
    assert.equal(all(exited).toArray().length, 0);
    const killed = remove(state, leader.ref, { reason: "DEATH", killer: null });
    assert.equal(all(advanceTo(killed, 50)).toArray().length, 0);
    const arrived = advanceTo(killed, 51);
    const [child] = all(arrived);
    assert.equal(child.definition.id, "enemy_1220_dzoms_2");
    assert.deepEqual(arrived.schedule.waiting.wave, [child.ref]);
    assert.ok(Math.abs(child.position[0] - position[0]) < 0.15);
    assert.ok(child.ref.get(advanceTo(arrived, 65)).position[0] > position[0] + 0.3);
});

function touch(state) {
    const parent = spawnEnemy(state, "enemy_1222_dpvt", "WALK", { destination: null });
    const next = advanceTo(
        remove(parent.state, parent.ref, { reason: "DEATH", killer: null }),
        state.tick + 31,
    );
    return { state: next, ref: next.schedule.waiting.wave.at(-1) };
}

test("Touch reduces physical and arts damage after defense while true damage bypasses it", () => {
    const child = touch(battle());
    function loss(type, power) {
        const { state } = deal(
            child.state,
            createRequest({
                source: null,
                target: child.ref,
                applyWay: "NONE",
                attackHit: null,
                parameters: { type, attack: { power } },
            }),
        );
        return (
            child.ref.get(child.state).vitality.health.hp - child.ref.get(state).vitality.health.hp
        );
    }
    near(loss("PHYSICAL", 200), 10);
    near(loss("ARTS", 100), 9);
    near(loss("TRUE", 100), 100);
});

test("a Touch needs a free slot before adding capacity and releases only its own share", () => {
    const child = touch(battle());
    const normal = spawnEnemy(child.state, "enemy_1222_dpvt", "WALK");
    const guard = target(normal.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const full = acquire(guard.state, guard.ref, normal.ref);
    assert.equal(child.ref.get(acquire(full, guard.ref, child.ref)).blockable.relation, null);
    const gained = acquire(guard.state, guard.ref, child.ref);
    const both = acquire(gained, guard.ref, normal.ref);
    assert.equal(guard.ref.get(both).blocker.relations.length, 2);
    const lost = remove(both, child.ref, { reason: "EXIT" });
    const current = guard.ref.get(lost);
    assert.equal(blocker.resolveCapacity(current.definition.blocker, current.blocker), 1);
    assert.equal(current.blocker.relations[0].blocked, normal.ref);
});

test("both creation tiers share six effective extra slots and retain a seventh contributor", () => {
    let state = battle();
    const children = [];
    for (let i = 0; i < 7; i++) {
        const parent = spawnEnemy(
            state,
            i % 2 === 0 ? "enemy_1362_dfat" : "enemy_1362_dfat_2",
            "WALK",
            { destination: null },
        );
        state = remove(parent.state, parent.ref, { reason: "DEATH", killer: null });
        children.push(state.schedule.waiting.wave.at(-1));
    }
    const guard = target(state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    state = guard.state;
    for (const child of children) state = acquire(state, guard.ref, child);
    const capacity = (state) => {
        const self = guard.ref.get(state);
        return blocker.resolveCapacity(self.definition.blocker, self.blocker);
    };
    assert.equal(guard.ref.get(state).blocker.relations.length, 7);
    assert.equal(capacity(state), 7);
    state = remove(state, children[0], { reason: "EXIT" });
    assert.equal(capacity(state), 7);
    state = remove(state, children[1], { reason: "EXIT" });
    assert.equal(capacity(state), 6);
});
