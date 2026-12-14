// Contract: [Branch](../../../../../docs/content/operators/defender/juggernaut/branch.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { tremble } from "../../../../../dist/core/effects/abnormal/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { createBlockerAttack } from "../../../../../dist/content/enemies/common/attack.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { tables } from "../../../../helpers/tables.js";
import { actionCapability } from "../../../../helpers/actions.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceTo, advanceUntil, near, chargeAndActivate } from "../../../../helpers/scenario.js";

const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

const build = overrides => resolve({ ...base, ...overrides }, tables);

function setup(overrides = {}) {
    const config = build(overrides);
    const { state, ref: host } = placeOperator(battle(), create(config), [1, 1]);
    return { state, host, config };
}

function activate(state, host) {
    return chargeAndActivate(state, host, 100);
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const maxHp = (state, host) => vitality.resolveMaxHp(host.get(state).definition.vitality, host.get(state).vitality);
const actionRef = (state, host, id) => actions.ref(host.get(state).action.actions.get(id));
const start = (state, host, id) => actions.start(state, actionRef(state, host, id));
const hasExecution = (state, host, id) => actions.hasExecution(state, host, id);
const trembles = (state, host) => effects.forHost(state, host).filter(effect => effect.definition === tremble).toArray();
const wound = (state, host) => damage(state, { attackHit: null,
    source: null, target: host, parameters: parameters(hp(state, host) - 1, "TRUE"),
}).state;

const opening = "branch/s2-opening";
const group = "branch/s2-group";

test("Branch's first aid samples current max HP once at skill end", () => {
    const { state, host, config } = setup();
    const active = activate(state, host);
    let current = update(active.state, host, vitality.setMaxHpContribution({
        id: "test/max-hp", group: null, value: [modifier({ addition: 1000 })],
    }));
    current = wound(current, host);
    current = skills.finish(current, active.value);
    near(hp(current, host), 1 + maxHp(current, host) * config.recoveryRatio);
});

test("Branch S2 opens without targets and releases tremble against current targets, interrupting engagement", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const active = activate(state, host);
    let current = step(active.state, []);
    assert.ok(hasExecution(current, host, opening));

    const departing = target(current, [2, 1]);
    current = advanceTo(departing.state, 17);
    current = update(current, departing.ref, appear([4, 1]));
    const melee = createBlockerAttack("normal-attack", { durationTicks: 30, releaseTicks: 18, maxScale: 1 });
    const late = target(current, [1.2, 1], {
        blockable: { volume: 1, restrictions: [] },
        action: { ...actionCapability(melee), engagementAttack: melee.id },
    });
    current = acquire(late.state, host, late.ref);
    const attacking = start(current, late.ref, melee.id);
    assert.ok(attacking.value);
    current = advanceUntil(attacking.state, s => trembles(s, late.ref).length > 0, 10);
    assert.equal(attacking.value.get(current), undefined);
    assert.equal(trembles(current, departing.ref).length, 0);
    near(hp(current, late.ref), 10000);
    current = advanceUntil(current, s => hasExecution(s, host, group), 70);
    assert.equal(hasExecution(current, host, opening), false);
});

test("Branch S2 group caps targets by effective block capacity, with a minimum of one", () => {
    const { state, host, config } = setup({ skillIndex: 1 });
    const blocked = target(state, [1.3, 1], { blockable: { volume: 1, restrictions: [] } });
    const nearby = target(blocked.state, [1.1, 1]);
    const third = target(nearby.state, [1.2, 1]);
    const fourth = target(third.state, [1.4, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    let current = acquire(fourth.state, host, blocked.ref);
    const active = activate(current, host);
    current = active.state;
    current = advanceUntil(current, s => hasExecution(s, host, group), 110);
    const targets = host.get(current).action.actions.get(group).execution.state.round.targets;
    assert.deepEqual(targets, [blocked.ref, fourth.ref, nearby.ref]);
    current = advanceUntil(current, s => [blocked.ref, nearby.ref, third.ref, fourth.ref].filter(ref => hp(s, ref) < 10000).length === 3, 100);
    near(hp(current, blocked.ref), 10000 - config.attributes.attack * 2.5);

    current = update(current, host, blocker.setCapacityContribution({
        id: "test/zero-block", group: null, value: [{ type: "ZERO" }],
    }));
    current = advanceUntil(current, s => {
        const execution = host.get(s).action.actions.get(group).execution;
        return execution !== null && execution.state.round.targets.length === 1;
    }, 110);
    assert.equal(host.get(current).action.actions.get(group).execution.state.round.targets.length, 1);
});
