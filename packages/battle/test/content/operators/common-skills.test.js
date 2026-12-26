// Contract: [Shared operator skills](../../../../../docs/content/common/README.md#干员公共技能).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSpeed } from "../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../dist/core/unit/capability/offense/index.js";
import { cancel, ref } from "../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../dist/core/unit/capability/vitality/index.js";
import * as skadi from "../../../dist/content/operators/guard/dreadnought/skadi/unit.js";
import { resolve as resolveSkadi } from "../../../dist/content/operators/guard/dreadnought/skadi/parameters.js";
import * as thorns from "../../../dist/content/operators/guard/lord/thorns/unit.js";
import { resolve as resolveThorns } from "../../../dist/content/operators/guard/lord/thorns/parameters.js";
import * as cuora from "../../../dist/content/operators/defender/protector/cuora/unit.js";
import { resolve as resolveCuora } from "../../../dist/content/operators/defender/protector/cuora/parameters.js";
import * as nightingale from "../../../dist/content/operators/medic/multi-target-medic/nightingale/unit.js";
import { resolve as resolveNightingale } from "../../../dist/content/operators/medic/multi-target-medic/nightingale/parameters.js";
import { advanceTo, advanceUntil, chargeAndActivate, deployOperator, near, target } from "../../helpers/scenario.js";
import { tables } from "../../helpers/tables.js";
import { damage, parameters } from "../../helpers/vitality.js";

const profile = { elite: 2, level: 60, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

test("Swift Strike keeps normal attacks and removes both bonuses on interruption", () => {
    const p = resolveSkadi(profile, tables);
    const { state, ref: host } = deployOperator(skadi, p, [1, 1]);
    const attack = resolveAttack(state, host.get(state));
    const speed = resolveSpeed(host.get(state));
    const enemy = target(state, [2, 1]);
    const windingUp = advanceTo(enemy.state, 5);
    const round = host.get(windingUp).action.actions.get("normal-attack").execution.ref;
    const active = chargeAndActivate(windingUp, host, p.skill.sp.cost.default).state;
    assert.equal(round.get(active)?.lifecycle, "ACTIVE");
    near(resolveAttack(active, host.get(active)), attack * 1.45);
    assert.equal(resolveSpeed(host.get(active)), speed + 45);
    const hit = advanceUntil(active, s => enemy.ref.get(s).vitality.health.hp < 10000, 45);
    near(enemy.ref.get(hit).vitality.health.hp, 10000 - attack * 1.45);
    const ended = cancel(hit, ref(host.get(hit).skill.activation));
    near(resolveAttack(ended, host.get(ended)), attack);
    assert.equal(resolveSpeed(host.get(ended)), speed);
});

test("ATK Up keeps the bonus through the last active tick", () => {
    const p = resolveThorns(profile, tables);
    const { state, ref: host } = deployOperator(thorns, p, [1, 1]);
    const attack = resolveAttack(state, host.get(state));
    const active = chargeAndActivate(state, host, p.skill.sp.cost.default).state;
    const last = advanceTo(active, p.skill.durationTicks);
    near(resolveAttack(last, host.get(last)), attack * 2);
    const ended = advanceTo(last, last.tick + 1);
    near(resolveAttack(ended, host.get(ended)), attack);
});

test("Healing Up strengthens an ordinary heal and removes its attack bonus on interruption", () => {
    const p = resolveNightingale(profile, tables);
    const { state, ref: host } = deployOperator(nightingale, p, [1, 1]);
    const ally = target(state, [2, 1], { side: { value: "ALLY" } });
    const injured = damage(ally.state, {
        source: null, target: ally.ref, attackHit: null, parameters: parameters(5000, "TRUE"),
    }).state;
    const active = chargeAndActivate(injured, host, p.skill.sp.cost.default).state;
    const hp = battle => ally.ref.get(battle).vitality.health.hp;
    const healed = advanceUntil(active, battle => hp(battle) > 5000, 90);
    near(hp(healed), 5000 + p.attributes.attack * 1.9);
    const ended = cancel(healed, ref(host.get(healed).skill.activation));
    near(resolveAttack(ended, host.get(ended)), p.attributes.attack);
});

test("DEF Up adds to Cuora's talent and leaves it intact on expiry", () => {
    const p = resolveCuora(profile, tables);
    const { state, ref: host } = deployOperator(cuora, p, [1, 1]);
    const defense = resolveDefense(state, host.get(state));
    const active = chargeAndActivate(state, host, p.skill.sp.cost.default).state;
    near(resolveDefense(active, host.get(active)), defense + p.attributes.defense * 0.8);
    const ended = advanceTo(active, p.skill.durationTicks + 1);
    near(resolveDefense(ended, host.get(ended)), defense);
});
