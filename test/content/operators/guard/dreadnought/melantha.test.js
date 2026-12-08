import { attribute, vitality } from "../../../../helpers/attribute.js";
// Contract: [content](../../../../../docs/architecture/content.md).
import { Hooks } from "../../../../../dist/core/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { tables } from "../../../../helpers/operator.js";
import { initialize, getUnit } from "../../../../helpers/unit.js";
import { createBattleState } from "../../../../helpers/battle.js";
import { add, remove, update } from "../../../../../dist/core/unit/operations.js";
import { setHook } from "../../../../../dist/core/unit/index.js";
import { completed } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { activate, advance, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { ref as skillRef } from "../../../../helpers/skill.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { fixtureBattlefieldState } from "../../../../helpers/battlefield.js";
import { ref } from "../../../../../dist/core/unit/index.js";
import { start, advance as advanceAction, ref as actionRef, cancel, forUnit } from "../../../../../dist/core/unit/capability/action/index.js";
import { advance as advanceBlocking, relations } from "../../../../../dist/core/battle/blocking/index.js";
import { invisible, invisibleRestriction } from "../../../../../dist/core/effects/visibility.js";

import { install, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { effectInitial } from "../../../../helpers/effect.js";

import { setType } from "../../../../../dist/core/unit/capability/layer/index.js";
import { setCategory } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { melee, hasMelee } from "../../../../../dist/content/common/targeting.js";

const configuration = { module: null, elite: 1, level: 55, potential: 6, skillIndex: 0, skillLevel: 7, trust: 100 };
const receiver = (restrictions = [], id = 1, position = [0.6, 0]) => initialize({
    id, position, definition: {
        id: "enemy", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions },
        vitality: vitality(10000),
        blockable: { volume: 1, restrictions: [] }, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] }, layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
    },
});
const source = () => initialize({
    id: 0, position: [0, 0], definition: create(resolve(configuration, tables)),
    initial: { occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } },
});

test("Melantha's talent and S1 affect real attacks, and the talent remains after S1 ends", () => {
    const actor = source();
    let battle = add(add(createBattleState(fixtureBattlefieldState([])), actor), receiver());
    const base = (738 + 25 + 65) * 1.08;
    assert.equal(resolveAttack(battle, actor.ref.get(battle)), base);

    battle = modify(battle, ref(actor), 40, false).state;
    battle = activate(battle, skillRef(getUnit(battle, 0)), null).state;
    const attack = actor.action.actions.get("normal-attack").definition;
    const started = start(battle, actionRef(actor.action.actions.get(attack)));
    battle = started.state;
    for (let tick = 0; tick <= 29; tick++) battle = advanceAction({ ...battle, tick }, started.value);
    assert.ok(Math.abs(getUnit(battle, 1).vitality.health.hp - (10000 - (738 + 25 + 65) * 1.58)) < 1e-6);

    battle = advance({ ...battle, tick: 600 }, ref(actor));
    assert.equal(resolveAttack(battle, actor.ref.get(battle)), base);
});

test("Melantha's ordinary attack still requires a visible target while blocking it", () => {
    const actor = source();
    const enemy = receiver([{ id: "hidden", group: null, value: invisibleRestriction }]);
    const battle = advanceBlocking(add(add(createBattleState(fixtureBattlefieldState([])), actor), enemy));
    assert.equal(relations(battle)[0].blocked, enemy.ref);
    const attack = actor.action.actions.get("normal-attack").definition;
    assert.equal(start(battle, actionRef(actor.action.actions.get(attack))).value, null);
});

test("Melantha's current range controls both attack selection and session eligibility", () => {
    const actor = source();
    const enemy = receiver([], 1, [3, 0]);
    let battle = add(add(createBattleState(fixtureBattlefieldState([])), actor), enemy);
    const host = ref(actor);

    battle = advanceActions(battle);
    assert.equal(host.get(battle).action.actions.get("normal-attack").execution, null);
    battle = update(battle, host, setTiles([[3, 0]]));
    battle = advanceActions(battle);
    const execution = host.get(battle).action.actions.get("normal-attack").execution;
    assert.deepEqual(execution.state.round.targets, [enemy.ref]);
    battle = update(battle, host, setTiles([]));
    for (let tick = 1; tick <= 45; tick++) battle = advanceActions({ ...battle, tick });
    assert.ok(getUnit(battle, 1).vitality.health.hp < 10000, "the already locked attack can finish");
    assert.equal(host.get(battle).action.actions.get("normal-attack").execution, null);
    assert.equal(host.get(battle).action.actions.get("normal-attack").state.inSession, false);
    assert.deepEqual(host.get(battle).range.tiles, []);
});

test("Melantha pays Begin on first entry, skips it for consecutive attacks, and restores it after a target gap or interruption", () => {
    const actor = source();
    let battle = advanceActions(add(add(createBattleState(fixtureBattlefieldState([])), actor), receiver()));
    const through = untilTick => {
        for (let tick = battle.tick + 1; tick <= untilTick; tick++) {
            battle = advanceActions({ ...battle, tick });
        }
    };
    const releases = () => battle.events
        .filter(event => event.type === "DAMAGE" && event.targetUnitId === 1)
        .map(event => event.tick);
    through(28);
    assert.deepEqual(releases(), []);
    through(29);
    assert.deepEqual(releases(), [29]);
    through(65);
    assert.deepEqual(releases(), [29]);
    through(66);
    assert.deepEqual(releases(), [29, 66]);

    const hidden = install(battle, ref(getUnit(battle, 1)), invisible, effectInitial);
    battle = hidden.state;
    through(90);
    assert.deepEqual(battle.events.filter(event => isContentEvent(event, attackStarted)).map(event => event.tick), [0, 45]);
    battle = removeEffect(battle, hidden.value);
    through(119);
    assert.deepEqual(releases(), [29, 66]);
    through(120);
    assert.deepEqual(releases(), [29, 66, 120]);

    battle = cancel({ ...battle, tick: 121 }, forUnit(battle, ref(actor))[0], "INTERRUPTED");
    through(164);
    assert.deepEqual(releases(), [29, 66, 120]);
    through(165);
    assert.deepEqual(releases(), [29, 66, 120, 165]);
});

test("ordinary melee takes the actual blocked target first and fills remaining slots without repeats", () => {
    const actor = source();
    const blocked = receiver();
    const ranged = receiver([], 2, [1, 0]);
    const range = resolve(configuration, tables).attack.range;
    const air = receiver([], 3, [1, 0]);
    const device = receiver([], 4, [1, 0]);
    let battle = [actor, blocked, ranged, air, device].reduce(add, createBattleState(fixtureBattlefieldState([])));
    battle = update(battle, air.ref, setType("AIR"));
    battle = update(battle, device.ref, setCategory("DEVICE"));
    battle = advanceBlocking(battle);
    assert.deepEqual(relations(battle).map(relation => relation.blocked), [blocked.ref]);

    const select = count => melee(battle, getUnit(battle, 0), range, count);
    assert.deepEqual(select(2), [blocked.ref, ranged.ref]);
    assert.deepEqual(select(5), [blocked.ref, ranged.ref]);
    assert.equal(hasMelee(battle, getUnit(battle, 0), []), true);
    battle = update(battle, blocked.ref, setCategory("DEVICE"));
    assert.deepEqual(select(1), [blocked.ref]);
    assert.deepEqual(select(2), [blocked.ref, ranged.ref]);
});

test("Melantha releases a locked attack after its target departs without starting damage settlement", () => {
    const actor = source();
    const enemy = receiver();
    let completions = 0;
    let battle = add(add(createBattleState(fixtureBattlefieldState([])), actor), enemy);
    battle = update(battle, actor.ref, setHook(completed, {
        id: "observe-completed",
        priority: 0,
        invoke(state) {
            completions++;
            return { state, value: undefined };
        },
    }));

    battle = advanceActions(battle);
    const execution = actor.ref.get(battle).action.actions.get("normal-attack").execution;
    assert.deepEqual(execution.state.round.targets, [enemy.ref]);
    battle = remove(battle, enemy.ref, { reason: "SCRIPT" });
    for (let tick = 1; tick <= 29; tick++) battle = advanceAction({ ...battle, tick }, execution.ref);

    assert.equal(battle.events.filter(event => event.type === "ACTION_RELEASED").length, 1);
    assert.equal(battle.events.some(event => event.type === "DAMAGE"), false);
    assert.equal(completions, 0);
});
