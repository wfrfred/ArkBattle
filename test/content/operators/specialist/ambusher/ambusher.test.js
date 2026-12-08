// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import * as presence from "../../../../../dist/core/unit/capability/presence/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, near } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ethan", level: 3 };
const setup = (configuration = {}, state = battle([], { rngState: 7 }), position = [2,1]) =>
    placeOperator(state, create(resolve({ ...profile, ...configuration }, tables)), position);
const enemy = (state, position) => target(state, position, {
    locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
}, { locomotion: { mode: "WALK" } });
const moveSpeed = (state, ref) => {
    const unit = ref.get(state);
    return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
};

test("branch evades physical and Arts independently of being untargetable, and taunt is -1", () => {
    const { state, ref: host } = setup();
    assert.equal(resolveTaunt(state, host.get(state)), -1);
    assert.equal(host.get(state).targetable.restrictions.length, 0);
    for (const type of ["PHYSICAL", "ARTS"]) {
        const result = damage(state, { source: null, target: host, parameters: parameters(1000, type) });
        assert.equal(result.value.received.reason, "MISS");
    }
    assert.equal(damage(state, { source: null, target: host, parameters: parameters(100, "TRUE") }).value.application.hpLoss, 100);
});

test("AMB-X applies independent move-speed factors, drops the child when target leaves, and cleans only its own source", () => {
    const first = setup({ module: moduleX });
    const target = enemy(first.state, [3,1]);
    let state = step(target.state, []);
    near(moveSpeed(state, target.ref), 0.8);
    const second = setup({ module: moduleX }, state, [3,1]);
    state = second.state;
    near(moveSpeed(state, target.ref), 0.64);
    state = remove(state, first.ref, { reason: "RETREAT" });
    near(moveSpeed(state, target.ref), 0.8);
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([6,1]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 1);
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([4,1]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 0.8);
    state = remove(state, second.ref, { reason: "RETREAT" });
    near(moveSpeed(state, target.ref), 1);
});

test("Ethan's ordinary attack and AMB-X aura follow the same current attack range", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const target = enemy(initial, [5, 1]);
    let state = step(target.state, []);
    near(moveSpeed(state, target.ref), 1);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);

    state = update(state, host, setTiles([[3, 0]]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 0.8);
    assert.deepEqual(host.get(state).action.actions.get("normal-attack").execution.state.round.targets, [target.ref]);

    state = update(state, host, setTiles([]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 1);
});

test("AMB-X repairs missing children without replacing retained ones and attaches in candidate order", () => {
    const first = setup({ module: moduleX });
    const incoming = enemy(first.state, [6,1]);
    const missing = enemy(incoming.state, [2,1]);
    const retained = enemy(missing.state, [3,1]);
    const leaving = enemy(retained.state, [4,1]);
    let state = step(leaving.state, []);
    const child = (state, target) => effects.forHost(state, target).find(effect => effect.definition.id === "ambusher/module-slow");
    const missingChild = child(state, missing.ref);
    const retainedChild = child(state, retained.ref);
    const leavingChild = child(state, leaving.ref);

    state = effects.remove(state, missingChild.ref);
    state = update(state, incoming.ref, presence.disappear());
    state = update(state, incoming.ref, presence.appear([2,1]));
    state = update(state, leaving.ref, presence.disappear());
    state = update(state, leaving.ref, presence.appear([6,1]));
    state = step(state, []);

    const incomingChild = child(state, incoming.ref);
    const repairedChild = child(state, missing.ref);
    assert.notEqual(repairedChild.ref, missingChild.ref);
    assert.equal(child(state, retained.ref).ref, retainedChild.ref);
    assert.equal(leavingChild.ref.get(state), undefined);
    assert.ok(incomingChild.id < repairedChild.id);

    state = step(state, []);
    for (const [target, expected] of [[incoming.ref, incomingChild], [missing.ref, repairedChild], [retained.ref, retainedChild]]) {
        assert.equal(child(state, target).ref, expected.ref);
        near(moveSpeed(state, target), 0.8);
    }
    near(moveSpeed(state, leaving.ref), 1);
});
