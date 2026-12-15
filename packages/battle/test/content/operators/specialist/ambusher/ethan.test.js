// Contract: [Ethan](../../../../../../../docs/content/operators/specialist/ambusher/ethan.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { bind } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { attribute } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ethan", level: 3 };
const build = overrides => resolve({ ...profile, ...overrides }, tables);
const setup = (configuration = {}) =>
    placeOperator(battle([], { rngState: 7 }), create(build(configuration)), [2,1]);
function enemy(state, position) {
    return target(state, position, {
        locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    }, { locomotion: { mode: "WALK" } });
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const bound = (state, ref) => effects.forHost(state, ref).some(effect => effect.definition === bind && effect.lifecycle === "ACTIVE");

test("S2 strengthens the independently sampled bind talent", () => {
    const configuration = { skillIndex: 1, module: moduleX };
    const { state: initial, ref: host } = setup(configuration);
    const attack = resolveAttack(initial, host.get(initial));
    let state = skills.modify(initial, host, 25, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    near(resolveAttack(state, host.get(state)), attack * 1.7);
    const targets = [];
    for (const position of [[1,1], [2,1], [3,1]]) {
        const spawned = enemy(state, position);
        state = spawned.state;
        targets.push(spawned.ref);
    }
    state = advanceTo(state, 20);
    for (const target of targets) near(hp(state, target), 10000 - attack * 1.7);
    assert.deepEqual(targets.map(target => bound(state, target)), [true, true, false]);

});

test("S1 applies poison to every attacked enemy", () => {
    const { state: initial } = setup();
    const first = enemy(initial, [2, 1]);
    const second = enemy(first.state, [3, 1]);
    const state = advanceUntil(second.state, current => current.events.some(event =>
        event.type === "DAMAGE" && event.damageType === "ARTS"
    ), 80);
    const pulses = state.events.filter(event => event.type === "DAMAGE" && event.damageType === "ARTS");
    assert.deepEqual(pulses.map(event => event.targetUnitId), [first.ref.id, second.ref.id]);
    const power = build({}).skill.poisonDamage;
    for (const pulse of pulses) near(pulse.amount, power);
});
