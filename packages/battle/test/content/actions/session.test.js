// Contract: [ThreePart attack session](../../../../../docs/research/cases/07-action-timing-and-animation.md), [Melantha](../../../../../docs/content/operators/guard/dreadnought/melantha.md), [Content Event](../../../../../docs/architecture/event.md#content-event).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { resolve } from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { tables } from "../../helpers/tables.js";
import { battle } from "../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil } from "../../helpers/scenario.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { invisible } from "../../../dist/core/effects/visibility.js";
import { install, remove as removeEffect } from "../../../dist/core/effect/index.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import { isContentEvent } from "../../../dist/core/battle/index.js";
import { attackStarted } from "../../../dist/content/common/actions/event.js";
import { effectInitial } from "../../helpers/effect.js";
import { attribute } from "../../helpers/attribute.js";

const config = { module: null, elite: 1, level: 55, potential: 6, skillIndex: 0, skillLevel: 7, trust: 100 };
const parameters = resolve(config, tables);
function setup() {
    const actor = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(parameters), [0, 0]);
    const enemy = target(actor.state, [0.6, 0], {
        blockable: { volume: 1, restrictions: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
    });
    return { state: enemy.state, host: actor.ref, enemy: enemy.ref };
}
function nextRelease(state) {
    const started = advanceUntil(state, current => current.events.some(event => isContentEvent(event, attackStarted)), 100);
    const released = advanceUntil(started, current => current.events.some(event => event.type === "DAMAGE"), 100);
    const start = started.events.find(event => isContentEvent(event, attackStarted));
    return { state: released, start, windup: released.tick - started.tick };
}

test("ThreePart attack session pays Begin after entry, target gaps and interruption, not during a continuous session", () => {
    const { state, host, enemy } = setup();
    const first = nextRelease(state);
    assert.equal(first.start.payload.beginUntilTick, first.start.tick + 15);
    assert.equal(first.start.payload.timeFactor, 1);
    assert.equal(first.windup, 29);

    const continuous = nextRelease(first.state);
    assert.equal(continuous.start.payload.beginUntilTick, null);
    assert.equal(continuous.start.payload.timeFactor, 1.5);
    assert.equal(continuous.windup, 21);

    const hidden = install(continuous.state, enemy, invisible, effectInitial);
    let current = advanceTo(hidden.state, hidden.state.tick + 60);
    assert.equal(actions.hasExecution(current, host, null), false);
    current = removeEffect(current, hidden.value);
    const resumed = nextRelease(current);
    assert.equal(resumed.windup, 29);

    current = actions.cancel(resumed.state, actions.forUnit(resumed.state, host)[0], "INTERRUPTED");
    const restarted = nextRelease(current);
    assert.equal(restarted.windup, 29);
});
