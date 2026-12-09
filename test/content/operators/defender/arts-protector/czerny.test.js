// Contract: [车尔尼](../../../../../docs/content/operators/defender/arts-protector/czerny.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/defender/arts-protector/czerny/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/arts-protector/czerny/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { duration, install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveMaxHp, resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters as hit } from "../../../../helpers/vitality.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const maxHp = self => resolveMaxHp(self.definition.vitality, self.vitality);

test("T1 counters ordinary arts damage synchronously before that hit raises S2 attack", () => {
    const p = resolve(profile, tables);
    const host = placeOperator(battle(), create(p), [1, 1]);
    const paths = [];
    const enemy = target(host.state, [5, 1], { hooks: Hooks.empty().set(receiving, {
        id: "observe-counter", priority: 0,
        invoke: (battle, context, value) => {
            if (context.type === "DAMAGE") paths.push(context.request.applyWay);
            return { state: battle, value };
        },
    }) });
    assert.equal(resolveResistance(enemy.state, host.ref.get(enemy.state)), p.attributes.resistance + p.talent.resistance);
    const started = chargeAndActivate(enemy.state, host.ref, p.skill.cost);
    let state = damage(started.state, { attackHit: null, source: enemy.ref, target: host.ref, applyWay: "RANGED", parameters: hit(100, "ARTS") }).state;
    near(10000 - hp(state, enemy.ref), p.attributes.attack * p.talent.reflectScale);
    assert.deepEqual(paths, ["RANGED"]);
    near(resolveAttack(state, host.ref.get(state)), p.attributes.attack * (1 + p.skill.attackPerHit));
    const before = hp(state, enemy.ref);
    state = damage(state, { attackHit: null, source: enemy.ref, target: host.ref, attackType: "BUFF", parameters: hit(100, "ARTS") }).state;
    assert.equal(hp(state, enemy.ref), before);
});

test("S2 raises HP and taunt, samples stacked attack at the delayed area release, and clears at the fixed end", () => {
    const p = resolve(profile, tables);
    const host = placeOperator(battle([], { rows: 5 }), create(p), [1, 1]);
    const ground = target(host.state, [3, 1]);
    const air = target(ground.state, [1, 3], { layer: { type: "AIR" } });
    const outside = target(air.state, [3, 3]);
    const started = chargeAndActivate(outside.state, host.ref, p.skill.cost);
    let state = started.state;
    near(maxHp(host.ref.get(state)), p.attributes.maxHp * (1 + p.skill.maxHp));
    near(resolveTaunt(state, host.ref.get(state)), p.attributes.taunt + p.skill.taunt);
    for (let i = 0; i < p.skill.maxStacks - 1; i++) {
        state = damage(state, { attackHit: null, source: null, target: host.ref, parameters: hit(10, "TRUE") }).state;
    }

    const start = started.state.tick;
    state = advanceTo(state, start + p.skill.finalDelay + 1);
    assert.equal(hp(state, ground.ref), 10000);
    assert.equal(host.ref.get(state).action.actions.get("czerny/final-attack").execution.lifecycle, "ACTIVE");
    const late = target(state, [2, 1]);
    state = late.state;
    for (let i = 0; i < 2; i++) {
        state = damage(state, { attackHit: null, source: null, target: host.ref, parameters: hit(10, "TRUE") }).state;
    }
    const attack = p.attributes.attack * (1 + p.skill.maxStacks * p.skill.attackPerHit);
    near(resolveAttack(state, host.ref.get(state)), attack);
    state = advanceTo(state, start + p.skill.finalDelay + 16);
    near(10000 - hp(state, ground.ref), attack * p.skill.finalScale);
    near(10000 - hp(state, air.ref), attack * p.skill.finalScale);
    assert.equal(hp(state, outside.ref), 10000);
    assert.equal(hp(state, late.ref), 10000);
    state = advanceTo(state, start + p.skill.durationTicks + 1);
    assert.equal(host.ref.get(state).skill.activation, null);
    near(maxHp(host.ref.get(state)), p.attributes.maxHp);
    near(resolveAttack(state, host.ref.get(state)), p.attributes.attack);
    near(resolveTaunt(state, host.ref.get(state)), p.attributes.taunt);
});

test("S2 final attack opportunity is not retried after control blocks its scheduled start", () => {
    const p = resolve(profile, tables);
    const host = placeOperator(battle(), create(p), [1, 1]);
    const enemy = target(host.state, [3, 1]);
    const started = chargeAndActivate(enemy.state, host.ref, p.skill.cost);
    let state = advanceTo(started.state, p.skill.finalDelay - 1);
    state = install(state, host.ref, stun, {
        source: enemy.ref, scopes: [], resistable: false, durable: false,
        expiration: duration(6), enabled: true,
    }).state;
    state = advanceTo(state, p.skill.finalDelay + 8);
    const close = target(state, [1.2, 1]);
    state = advanceTo(close.state, p.skill.durationTicks + 1);
    assert.equal(hp(state, enemy.ref), 10000);
    assert.equal(hp(state, close.ref), 10000);
    assert.equal(host.ref.get(state).skill.activation, null);
});
