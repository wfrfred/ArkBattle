// Contract: [Kichisei](../../../../../docs/content/operators/sniper/spreadshooter/kichisei.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/spreadshooter/kichisei/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/spreadshooter/kichisei/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { bind, sluggish, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { createRequest, formula, output } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_kichi", level: 3 } };

test("T1 counts different enemy definition IDs only, caps the post-defense bonus and resets on reentry", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(source.state, [3, 0], { vitality: vitality(10000, { defense: attribute(100) }) });
    const calculate = (state, host) => {
        const request = createRequest({
            attackHit: null,
            source: host, target: victim.ref, applyWay: "MELEE",
            parameters: { type: "PHYSICAL", attack: { power: 200 } },
        });
        return output(formula(state, request, request.source)).value.initial.amount;
    };
    let state = victim.state;
    let count = 0;
    for (const [id, distinct] of [["a", true], ["a", false], ["b", true], ["c", true], ["d", true], ["e", false]]) {
        const spawned = target(state, [3, 0], { id, vitality: vitality(1) });
        state = damage(spawned.state, { attackHit: null, source: source.ref, target: spawned.ref, parameters: parameters(1000, "TRUE") }).state;
        if (distinct) count++;
        near(calculate(state, source.ref), 100 * (1 + count * p.talent.scale));
    }
    state = remove(state, source.ref, { reason: "SCRIPT" });
    const returned = placeOperator(state, create(p), [1, 1]);
    near(calculate(returned.state, returned.ref), 100);
});

function skillScene(skillIndex) {
    const p = resolve({ ...profile, skillIndex }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const first = target(source.state, [3, 0], { vitality: vitality(1000000) });
    const second = target(first.state, [3, 2], { vitality: vitality(1000000) });
    const state = chargeAndRequest(second.state, source.ref, p.skill.cost);
    return { state, source: source.ref, targets: [first.ref, second.ref], p };
}

function nextRound(state, targets) {
    return advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE" && e.targetUnitId === targets[0].id), 130);
}

test("S1 stacks once per volley, saturates and starts fresh after switching back", () => {
    const scene = skillScene(0);
    const { source, targets, p } = scene;
    let state = scene.state;
    const base = p.attributes.attack;
    for (let round = 0; round <= p.skill.maxStacks; round++) {
        state = nextRound(state, targets);
        const hits = state.events.filter(e => e.type === "DAMAGE" && targets.some(t => t.id === e.targetUnitId));
        assert.equal(hits.length, 2);
        for (const hit of hits) near(hit.amount, base * (1 + round * p.skill.attack));
        near(resolveAttack(state, source.get(state)), base * (1 + Math.min(round + 1, p.skill.maxStacks) * p.skill.attack));
    }
    state = advanceTo(state, source.get(state).skill.activation.duration.endsAtTick + 1);
    near(resolveAttack(state, source.get(state)), base);
    state = nextRound(state, targets);
    for (const hit of state.events.filter(e => e.type === "DAMAGE")) near(hit.amount, base);

    state = chargeAndRequest(state, source, p.skill.cost);
    state = nextRound(state, targets);
    for (const hit of state.events.filter(e => e.type === "DAMAGE")) near(hit.amount, base);
    near(resolveAttack(state, source.get(state)), base * (1 + p.skill.attack));
});

test("S2 cycles control once per volley and resets to slow on the next activation", () => {
    const scene = skillScene(1);
    const { source, targets, p } = scene;
    const control = (state, target) => effects.forHost(state, target).filter(e => [sluggish, bind, stun].includes(e.definition) && e.lifecycle === "ACTIVE").toArray().map(e => e.definition);
    let state = scene.state;
    for (const status of [sluggish, bind, stun, sluggish]) {
        state = nextRound(state, targets);
        for (const hit of state.events.filter(e => e.type === "DAMAGE")) near(hit.amount, p.attributes.attack * (1 + p.skill.attack));
        for (const target of targets) {
            assert.deepEqual(control(state, target), [status]);
        }
    }

    state = skills.finish(state, skills.ref(source.get(state).skill.activation));
    for (const target of targets) assert.deepEqual(control(state, target), [sluggish]);
    state = advanceTo(state, state.tick + p.skill.sluggishTicks);
    state = nextRound(state, targets);
    for (const target of targets) assert.deepEqual(control(state, target), []);

    state = chargeAndRequest(state, source, p.skill.cost);
    state = nextRound(state, targets);
    for (const target of targets) assert.deepEqual(control(state, target), [sluggish]);
});
