// Contract: [Melantha](../../../../../docs/content/operators/guard/dreadnought/melantha.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, near } from "../../../../helpers/scenario.js";
import { remove, update, setHook } from "../../../../../dist/core/unit/index.js";
import { completed } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { advance as advanceBlocking, relations } from "../../../../../dist/core/battle/blocking/index.js";
import { invisibleRestriction, invisible } from "../../../../../dist/core/effects/visibility.js";
import { install, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { attribute } from "../../../../helpers/attribute.js";

const config = { module: null, elite: 1, level: 55, potential: 6, skillIndex: 0, skillLevel: 7, trust: 100 };
const parameters = resolve(config, tables);
function setup(position = [0.6, 0], restrictions = []) {
    const actor = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(parameters), [0, 0]);
    const enemy = target(actor.state, position, {
        blockable: { volume: 1, restrictions: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions },
    });
    return { state: enemy.state, host: actor.ref, enemy: enemy.ref };
}
const normal = (state, host) => host.get(state).action.actions.get("normal-attack");
function through(state, tick) {
    for (let next = state.tick + 1; next <= tick; next++) state = advanceActions({ ...state, tick: next });
    return state;
}

test("Melantha's talent and S1 affect real attacks, and the talent remains after S1 ends", () => {
    const { state, host, enemy } = setup();
    const base = parameters.attributes.attack * 1.08;
    near(resolveAttack(state, host.get(state)), base);
    const charged = skills.modify(state, host, 40, false).state;
    const active = skills.activate(charged, skills.ref(host.get(charged).skill), null);
    let current = advanceActions(active.state);
    current = through(current, 29);
    near(enemy.get(current).vitality.health.hp, 10000 - parameters.attributes.attack * 1.58);
    current = skills.advance({ ...current, tick: 600 }, host);
    near(resolveAttack(current, host.get(current)), base);
});

test("Melantha's ordinary attack still requires a visible target while blocking it", () => {
    const { state, host, enemy } = setup([0.6, 0], [{ id: "hidden", group: null, value: invisibleRestriction }]);
    const blocked = advanceBlocking(state);
    assert.equal(relations(blocked)[0].blocked, enemy);
    assert.equal(actions.start(blocked, normal(blocked, host).ref).value, null);
});

test("Melantha's current range controls attack selection without invalidating an already bound attack", () => {
    const { state, host, enemy } = setup([3, 0]);
    let current = advanceActions(state);
    assert.equal(normal(current, host).execution, null);
    current = advanceActions(update(current, host, setTiles([[3, 0]])));
    assert.equal(current.events.find(event => isContentEvent(event, attackStarted)).payload.targetUnitId, enemy.id);
    current = update(current, host, setTiles([]));
    current = through(current, 45);
    assert.ok(enemy.get(current).vitality.health.hp < 10000);
    assert.equal(normal(current, host).execution, null);
});

test("Melantha pays Begin after entry, target gaps and interruption, not during a continuous session", () => {
    const { state, host, enemy } = setup();
    let current = advanceActions(state);
    const releases = () => current.events
        .filter(event => event.type === "DAMAGE" && event.targetUnitId === enemy.id).map(event => event.tick);
    current = through(current, 28);
    assert.deepEqual(releases(), []);
    current = through(current, 29);
    assert.deepEqual(releases(), [29]);
    current = through(current, 66);
    assert.deepEqual(releases(), [29, 66]);

    const hidden = install(current, enemy, invisible, effectInitial);
    current = through(hidden.state, 90);
    assert.deepEqual(current.events.filter(event => isContentEvent(event, attackStarted)).map(event => event.tick), [0, 45]);
    current = through(removeEffect(current, hidden.value), 120);
    assert.deepEqual(releases(), [29, 66, 120]);

    current = actions.cancel({ ...current, tick: 121 }, actions.forUnit(current, host)[0], "INTERRUPTED");
    current = through(current, 165);
    assert.deepEqual(releases(), [29, 66, 120, 165]);
});

test("Melantha releases a locked attack after its target departs without starting damage settlement", () => {
    const { state, host, enemy } = setup();
    let completions = 0;
    let current = update(state, host, setHook(completed, {
        id: "observe-completed", priority: 0,
        invoke(state) { completions++; return { state, value: undefined }; },
    }));
    current = advanceActions(current);
    const execution = normal(current, host).execution.ref;
    current = remove(current, enemy, { reason: "SCRIPT" });
    for (let tick = 1; tick <= 29; tick++) current = actions.advance({ ...current, tick }, execution);
    assert.equal(current.events.filter(event => event.type === "ACTION_RELEASED").length, 1);
    assert.equal(current.events.some(event => event.type === "DAMAGE"), false);
    assert.equal(completions, 0);
});
