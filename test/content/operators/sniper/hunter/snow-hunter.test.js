// Contract: [Snow Hunter](../../../../../docs/content/operators/sniper/hunter/snow-hunter.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/hunter/snow-hunter/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/hunter/snow-hunter/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as locomotion from "../../../../../dist/core/unit/capability/locomotion/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, advanceTo, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

function reload(state, source) {
    return source.get(state).action.actions.get("hunter/reload");
}
function hits(state, receiver) {
    return state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === receiver.id);
}

test("S1 waits through empty-magazine loading, then replaces one shot and consumes its round after release", () => {
    const p = resolve({ ...profile, elite: 0, level: 50, skillLevel: 1 }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(source.state, [3, 1], { vitality: vitality(1000000) });
    let state = advanceUntil(victim.state, s => reload(s, source.ref).execution !== null, 250);
    state = skills.modify(state, source.ref, p.skill.cost, false).state;
    assert.equal(reload(state, source.ref).state.count, 0);
    assert.equal(skills.canActivate(state, skills.ref(source.ref.get(state).skill), null), false);
    const begin = reload(state, source.ref).execution.startedAtTick;
    state = advanceTo(state, begin + 48);
    assert.equal(source.ref.get(state).skill.activation, null);
    state = step(state, []);
    assert.ok(source.ref.get(state).skill.activation);
    assert.equal(reload(state, source.ref).state.count, 1);
    state = advanceUntil(state, s => reload(s, source.ref).state.count === 0, 48);
    state = advanceUntil(state, s => hits(s, victim.ref).length > 0, 12);
    near(hits(state, victim.ref)[0].amount, p.attributes.attack * p.magazine.scale * p.skill.scale);
});

test("T1 launches once on actual skill activation and applies cold with its independent fixed-delay damage", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(source.state, [3, 1]);
    let state = skills.modify(victim.state, source.ref, p.skill.cost, false).state;
    state = step(state, []);
    const activationTick = state.events.find(e => e.type === "SKILL_ACTIVATED").tick;
    assert.equal(Array.from(projectiles.all(state).filter(shot => shot.definition.id === "projectile_chr_snhunt_animal")).length, 1);
    state = advanceTo(state, activationTick + 3);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = step(state, []);
    assert.equal(hits(state, victim.ref).length, 1);
    near(hits(state, victim.ref)[0].amount, p.attributes.attack * p.talent.scale);
    assert.ok(forHost(state, victim.ref).some(effect => effect.definition.id.includes("cold")));
    assert.equal(reload(state, source.ref).state.count, 8);
});

test("S2 fires from an empty magazine, sampling the non-moving multiplier independently at both hits", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(source.state, [5, 1], {
        vitality: vitality(1000000),
        locomotion: {
            speed: attribute(0.01), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
    }, { locomotion: { mode: "WALK" } });
    let state = advanceUntil(victim.state, s => reload(s, source.ref).execution !== null, 450);
    assert.equal(reload(state, source.ref).state.count, 0);
    state = chargeAndRequest(state, source.ref, p.skill.cost);
    assert.equal(reload(state, source.ref).execution, null);
    state = update(state, victim.ref, locomotion.setTarget({ goal: [6, 1], nextPoint: [6, 1] }));
    state = advanceUntil(state, s => hits(s, victim.ref).some(e => e.amount > p.attributes.attack * 2), 45);
    near(hits(state, victim.ref).find(e => e.amount > p.attributes.attack * 2).amount,
        p.attributes.attack * p.magazine.scale * p.skill.movingScale);
    assert.ok(projectiles.all(state).some(shot => shot.definition.id === "projectile_chr_snhunt_02"));
    state = update(state, victim.ref, locomotion.setTarget(null));
    state = advanceUntil(state, s => hits(s, victim.ref).some(e => e.amount > p.attributes.attack * 2), 45);
    near(hits(state, victim.ref).find(e => e.amount > p.attributes.attack * 2).amount,
        p.attributes.attack * p.magazine.scale * p.skill.stillScale);
    assert.equal(reload(state, source.ref).state.count, 0);
    state = advanceUntil(state, s => source.ref.get(s).skill.activation === null, 48);
    assert.equal(reload(state, source.ref).state.count, 0);
});
