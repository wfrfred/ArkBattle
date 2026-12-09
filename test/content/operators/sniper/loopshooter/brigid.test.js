// Contract: [Brigid's specific mechanics](../../../../../docs/content/operators/sniper/loopshooter/brigid.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { brigid, shot } from "./scenario.js";

test("S1 flies to distinct targets and revisits an earlier target only when no new target remains", () => {
    const source = brigid();
    const a = target(source.state, [3, 1]);
    const b = target(a.state, [3, 2], {
        targetable: {
            category: "DEFAULT", hatred: "CREATION_ORDER",
            taunt: { default: -1, min: -2, max: 2 }, restrictions: [],
        },
    });
    let state = skills.modify(b.state, source.ref, source.parameters.skill.cost, false).state;
    state = advanceUntil(state, current => shot(current) !== undefined, 30);
    const reference = projectiles.ref(shot(state));
    const hits = [];

    while (reference.get(state) !== undefined) {
        state = step(state, []);
        hits.push(...state.events.filter(event => event.type === "DAMAGE"));
    }
    assert.deepEqual(hits.map(event => event.targetUnitId), [a.ref.id, b.ref.id, a.ref.id]);
    assert.ok(hits[1].tick > hits[0].tick + 1);
    assert.ok(hits[2].tick > hits[1].tick + 1);
    for (const hit of hits) near(hit.amount, source.parameters.attributes.attack * source.parameters.skill.scale);
});

test("S2 can activate empty; missed initial hit still attaches an independent 8/15/23/30-tick cut", () => {
    const source = brigid({ skillIndex: 1 });
    let state = update(source.state, source.ref, offense.setHitRateContribution("PHYSICAL", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    state = chargeAndRequest(state, source.ref, source.parameters.skill.cost);
    assert.ok(source.ref.get(state).skill.activation);
    const victim = target(state, [3, 1]);
    state = advanceUntil(victim.state, current => forHost(current, victim.ref).some(e => e.definition.id === "brigid/cut"), 30);
    const impactTick = state.tick - 1;
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    assert.ok(forHost(state, victim.ref).some(e => e.definition.id.includes("sluggish")));
    assert.ok(shot(state));
    state = skills.cancel(state, skills.ref(source.ref.get(state).skill.activation), "INTERRUPTED");
    state = update(state, source.ref, actions.setRestriction({ id: "test/pause", group: null, value: { allows: () => false } }));
    state = projectiles.remove(state, projectiles.ref(shot(state)), "ELIMINATED");
    const ticks = [];
    while (state.tick <= impactTick + 30) {
        state = step(state, []);
        ticks.push(...state.events.filter(event => event.type === "DAMAGE").map(event => event.tick - impactTick));
    }
    assert.deepEqual(ticks, [8, 15, 23, 30]);
    near(victim.ref.get(state).vitality.health.hp, 10000 - 4 * source.parameters.attributes.attack);
});

test("S2 returns before its planned wait if the target disappears", () => {
    const source = brigid({ skillIndex: 1 });
    let state = chargeAndRequest(source.state, source.ref, source.parameters.skill.cost);
    const victim = target(state, [3, 1]);
    state = advanceUntil(victim.state, current => current.events.some(event => event.type === "DAMAGE"), 30);
    const reference = projectiles.ref(shot(state));
    const impactTick = state.tick;
    const impactPosition = reference.get(state).position;
    for (let i = 0; i < 3; i++) {
        state = step(state, []);
        assert.deepEqual(reference.get(state).position, impactPosition);
    }
    state = remove(state, victim.ref, { reason: "SCRIPT" });
    state = advanceUntil(state, current => reference.get(current) === undefined, 30);
    assert.ok(state.tick - impactTick < source.parameters.skill.pauseTicks);
});

test("T1 unlocks a single lasting dodge and module attack bonus on outputs even when all hits fail", () => {
    const source = brigid({ module: { id: "uniequip_002_brigid", level: 3 } });
    const victim = target(source.state, [2, 1]);
    let state = victim.state;
    const makeOutput = battle => {
        const request = damage.createRequest({
            source: source.ref, target: victim.ref, applyWay: "RANGED", attackHit: "HIT_FAILED",
            parameters: { type: "PHYSICAL", attack: { power: source.parameters.attributes.attack } },
        });
        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
    };
    for (let i = 1; i < source.parameters.talent.count; i++) state = makeOutput(state);
    assert.equal(forHost(state, source.ref).some(e => e.definition.id === "protection/dodge"), false);
    near(offense.resolveAttack(state, source.ref.get(state)), source.parameters.attributes.attack);
    state = makeOutput(state);
    state = makeOutput(state);
    assert.equal(forHost(state, source.ref).filter(e => e.definition.id === "protection/dodge").toArray().length, 1);
    near(offense.resolveAttack(state, source.ref.get(state)), source.parameters.attributes.attack * (1 + source.parameters.talent.attack));
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
});
