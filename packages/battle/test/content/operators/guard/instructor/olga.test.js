// Contract: [奥尔佳](../../../../../../../docs/content/operators/guard/instructor/olga.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/instructor/olga/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/instructor/olga/unit.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { damageBlockOnce } from "../../../../../dist/core/effects/protection/index.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const configuration = {
    elite: 2, level: 80, potential: 5, trust: 100,
    skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_alga", level: 3 },
};
const atk = (state, ref) => resolveAttack(state, ref.get(state));
const taunt = (state, ref) => resolveTaunt(state, ref.get(state));
const slow = (state, ref) => forHost(state, ref).some(e => e.definition === sluggish && e.lifecycle === "ACTIVE");
const damage = e => e.type === "DAMAGE";
const hit = state => advanceUntil(state, current => current.events.some(damage), 60);

function elite(state, position, attack, overrides = {}) {
    return target(state, position, {
        rank: { value: "ELITE" },
        offense: { attack: attribute(attack) },
        ...overrides,
    });
}

test("Olga samples nearby elite enemies for its allied profession aura and S1 locks the highest attack elite", () => {
    const p = resolve(configuration, tables);
    const ally = target(battle(), [3, 2], {
        side: { value: "ALLY" },
        profession: { base: "SNIPER", sub: "MARKSMAN", extra: [] },
    });
    const token = target(ally.state, [3, 0], {
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: ["SNIPER"] },
    });
    const source = placeOperator(token.state, create(p), [2, 1]);
    const base = p.talent.attack;
    const full = base + p.talent.eliteAttack;

    near(atk(source.state, source.ref), p.attributes.attack * (1 + base));
    near(atk(source.state, ally.ref), 10 * (1 + base));
    near(atk(source.state, token.ref), 10);

    const teammate = placeOperator(source.state, create(p), [3, 1]);
    near(atk(teammate.state, ally.ref), 10 * (1 + 2 * base));
    const alone = remove(teammate.state, teammate.ref, { reason: "SCRIPT" });
    near(atk(alone, ally.ref), 10 * (1 + base));

    const flying = elite(alone, [4, 1], 1000, {
        layer: { type: "AIR" },
        targetable: {
            category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0),
            restrictions: [{ id: "test/untargetable", group: null, value: { allows: () => false } }],
        },
    });
    let state = advanceTo(flying.state, 3);
    near(atk(state, ally.ref), 10 * (1 + base));
    state = advanceTo(state, 4);
    near(atk(state, ally.ref), 10 * (1 + full));
    near(atk(state, token.ref), 10);
    state = update(state, flying.ref, disappear());
    state = advanceTo(state, 7);
    near(atk(state, ally.ref), 10 * (1 + base));

    const held = target(state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const lower = elite(held.state, [3, 1], 300);
    const higher = elite(lower.state, [4, 1], 200);
    state = update(higher.state, higher.ref, setAttackContribution({
        id: "test/attack", group: null, value: [modifier({ addition: 200 })],
    }));
    state = acquire(state, source.ref, held.ref);
    state = modify(state, source.ref, p.skill.cost, false).state;
    const first = hit(state);
    const firstHit = first.events.find(damage);
    assert.equal(firstHit.targetUnitId, higher.ref.id);
    near(firstHit.amount, p.attributes.attack * (1 + full) * p.skill.scale * p.unblockedScale);

    const later = elite(first, [3, 1], 1000);
    const second = hit(later.state);
    const secondHit = second.events.find(damage);
    assert.equal(secondHit.targetUnitId, higher.ref.id);
    assert.equal(secondHit.tick - firstHit.tick, 7);

    state = second;
    for (const victim of [lower.ref, higher.ref, later.ref]) {
        state = update(state, victim, disappear());
    }
    const rear = elite(state, [1.35, 1], 500, { blockable: { volume: 1, restrictions: [] } });
    state = acquire(rear.state, source.ref, rear.ref);
    state = advanceTo(state, state.tick + 4);
    near(atk(state, ally.ref), 10 * (1 + full));
    state = hit(state);
    assert.equal(state.events.find(damage).targetUnitId, rear.ref.id);
});

test("Olga S2 expands detection and transfers only its taunt while the earlier sluggish survives", () => {
    const p = resolve({ ...configuration, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const first = elite(source.state, [4, 1], 200);
    near(atk(first.state, source.ref), p.attributes.attack * (1 + p.talent.attack));
    const active = chargeAndActivate(first.state, source.ref, p.skill.cost);
    const total = (p.talent.attack + p.talent.eliteAttack) * p.skill.talentScale;
    near(atk(active.state, source.ref), p.attributes.attack * (1 + p.skill.attack + total));

    let state = hit(active.state);
    assert.equal(state.events.find(damage).targetUnitId, first.ref.id);
    assert.equal(taunt(state, first.ref), p.skill.taunt);
    assert.ok(slow(state, first.ref));
    const second = elite(state, [3, 1], 300);
    state = hit(second.state);
    assert.equal(state.events.find(damage).targetUnitId, second.ref.id);
    assert.equal(taunt(state, first.ref), 0);
    assert.equal(taunt(state, second.ref), p.skill.taunt);
    assert.ok(slow(state, first.ref));
    assert.ok(slow(state, second.ref));

    const firstOnSecond = state.events.find(damage).tick;
    state = hit(state);
    assert.equal(state.events.find(damage).targetUnitId, second.ref.id);
    state = advanceTo(state, firstOnSecond + p.skill.debuffTicks + 1);
    assert.equal(taunt(state, second.ref), 0);
    assert.ok(slow(state, second.ref));

    state = update(state, second.ref, disappear());
    const outer = elite(state, [4, 1], 200, { layer: { type: "AIR" } });
    const expiry = active.state.tick + p.skill.durationTicks;
    state = advanceTo(outer.state, expiry - 1);
    near(atk(state, source.ref), p.attributes.attack * (1 + p.skill.attack + total));
    state = advanceTo(state, expiry + 1);
    near(atk(state, source.ref), p.attributes.attack * (1 + p.talent.attack));
});

test("Olga S2 keeps the previous taunt when the next strike is blocked or lethal", () => {
    const p = resolve({ ...configuration, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const first = elite(source.state, [4, 1], 200);
    const active = chargeAndActivate(first.state, source.ref, p.skill.cost);
    const second = elite(hit(active.state), [3, 1], 300, { vitality: vitality(1) });

    const shield = install(second.state, second.ref, damageBlockOnce(), effectInitial);
    const blocked = advanceUntil(shield.state, state => shield.value.get(state) === undefined, 60);
    assert.equal(slow(blocked, second.ref), false);
    assert.equal(taunt(blocked, first.ref), p.skill.taunt);

    const lethal = hit(second.state);
    assert.equal(lethal.events.find(damage).targetUnitId, second.ref.id);
    assert.equal(taunt(lethal, first.ref), p.skill.taunt);
});
