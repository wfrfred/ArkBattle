// Contract: [莱塔尼亚盟约召唤物](../../../../../../docs/content/enemies/act3autochess/leithanien-summons.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { leithanienBond } from "../../../../dist/content/enemies/act3autochess/leithanien-summons/unit.js";
import { blocked } from "../../../../dist/core/battle/blocking/index.js";
import { healing } from "../../../../dist/core/battle/targeting/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { clear, install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { invincible } from "../../../../dist/core/effects/protection/index.js";
import { hasExecution, resolveSpeed, setSpeedContribution } from "../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

const measure = "enemy_9025_aclts";
const ensemble = "enemy_9026_acltm";

test("A measure cannot be selected for healing and dies to the seventh loss", () => {
    const summon = spawnEnemy(battle(), measure, "WALK", { destination: null });
    const first = advanceTo(summon.state, 31);
    const self = summon.ref.get(first);
    assert.equal(self.vitality.health.hp, 1997.5);
    assert.equal(healing(self)(first)(self), false);
    const last = advanceTo(first, 210);
    assert.equal(summon.ref.get(last).vitality.health.hp, 235);
    assert.equal(summon.ref.get(advanceTo(last, 211)), undefined);
});

const blockable = { volume: 1, restrictions: [] };

test("A measure pursues on the ground, holds one enemy through cooldown and resumes past invincibility", () => {
    const air = target(battle(), [0.8, 1], { layer: { type: "AIR" }, blockable });
    const far = target(air.state, [6, 1]);
    const guard = target(far.state, [2.5, 1], { blockable });
    const summon = spawnEnemy(guard.state, measure, "WALK", { destination: null });
    const held = advanceUntil(summon.state, (s) => blocked(s, summon.ref).length > 0, 60);
    const position = summon.ref.get(held).position;
    const other = target(held, [position[0], 1.68], { blockable });
    const idle = advanceTo(other.state, 100);
    assert.deepEqual(blocked(idle, summon.ref), [guard.ref]);
    assert.deepEqual(summon.ref.get(idle).position, position);
    assert.equal(guard.ref.get(idle).vitality.health.hp, 9550);
    assert.equal(air.ref.get(idle).vitality.health.hp, 10000);

    const immune = install(idle, guard.ref, invincible, effectInitial);
    const moving = advanceTo(immune.state, 110);
    assert.ok(summon.ref.get(moving).position[0] > position[0]);
});

test("An ensemble stops at range and switches from its preferred enemy to one of two held enemies", () => {
    const ranged = target(battle(), [3, 1]);
    const summon = spawnEnemy(ranged.state, ensemble, "WALK", { destination: null });
    const idle = advanceTo(summon.state, 70);
    assert.equal(ranged.ref.get(idle).vitality.health.hp, 9050);
    assert.deepEqual(summon.ref.get(idle).position, [1, 1]);
    const ally = target(idle, [1, 1], { side: { value: "ALLY" }, blockable });
    const first = target(ally.state, [1.5, 1], { blockable });
    const second = target(first.state, [1, 1.5], { blockable });
    const next = advanceTo(second.state, 130);
    assert.deepEqual(blocked(next, summon.ref), [first.ref, second.ref]);
    assert.equal(first.ref.get(next).vitality.health.hp, 9050);
    assert.equal(second.ref.get(next).vitality.health.hp, 10000);
    assert.equal(ranged.ref.get(next).vitality.health.hp, 9050);
});

test("Three normal attacks fund two full shots under silence and the next normal waits a new period", () => {
    const enemy = target(battle(), [3, 1]);
    const summon = spawnEnemy(enemy.state, ensemble, "WALK", { destination: null });
    const muted = install(summon.state, summon.ref, silence, effectInitial);
    const fast = update(muted.state, summon.ref, setSpeedContribution({
        id: "haste", group: null, value: [modifier({ addition: 200 })],
    }));
    const cast = advanceUntil(fast, (s) => hasExecution(s, summon.ref, "Sk1"), 110);
    const hp = (s) => enemy.ref.get(s).vitality.health.hp;
    assert.equal(hp(cast), 7150);
    const hit = advanceUntil(cast, (s) => hp(s) < 7150, 30);
    assert.equal(hp(hit), 6200);
    const double = advanceUntil(hit, (s) => hp(s) < 6200, 10);
    assert.equal(double.tick - hit.tick, 7);
    assert.equal(hp(double), 5250);
    assert.equal(summon.ref.get(double).skill.sp.value, 0);
    assert.equal(hp(advanceTo(double, 165)), 5250);
    assert.equal(hp(advanceTo(double, 190)), 4300);
});

function summonWithBond(state, id, hooks) {
    return spawnEnemy(state, id, "WALK", {
        destination: null,
        checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 999 * 30, timer: null }],
        hooks,
    });
}

test("Only summoned units with bond input sample the effective stack count every 0.3 s", () => {
    const bare = spawnEnemy(battle(), measure, "WALK", { destination: null });
    const hooks = leithanienBond({
        stacks: (s) => s.tick < 5 ? 0 : 10,
        isBeneficiary: () => false,
    });
    const small = summonWithBond(bare.state, measure, hooks);
    const large = summonWithBond(small.state, ensemble, hooks);
    const power = (state, unit) => resolveAttack(state, unit.ref.get(state));
    near(power(large.state, small), 585);
    const before = advanceTo(large.state, 9);
    near(power(before, large), 1235);
    const after = advanceTo(before, 10);
    near(power(after, bare), 450);
    near(power(after, large), 1330);
});

test("Each ensemble accelerates only eligible operators present at entry and removes its own bonus", () => {
    const operator = {
        side: { value: "ALLY" }, profession: { base: "CASTER", sub: "CORE_CASTER", extra: [] },
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
    };
    const member = target(battle(), [7, 1], operator);
    const outsider = target(member.state, [1, 1], operator);
    const hooks = leithanienBond({
        stacks: () => 0,
        isBeneficiary: (_state, _source, recipient) => recipient !== outsider.ref,
    });
    const bare = spawnEnemy(outsider.state, ensemble, "WALK", { destination: null });
    const small = summonWithBond(bare.state, measure, hooks);
    const first = summonWithBond(small.state, ensemble, hooks);
    const second = summonWithBond(first.state, ensemble, hooks);
    const late = target(second.state, [5, 1], operator);
    const active = advanceTo(late.state, 40);
    assert.equal(resolveSpeed(member.ref.get(active)), 140);
    for (const unit of [outsider, late, small, first, second]) {
        assert.equal(resolveSpeed(unit.ref.get(active)), 100);
    }
    const one = clear(active, first.ref);
    assert.equal(resolveSpeed(member.ref.get(one)), 120);
    const none = advanceTo(one, 211);
    assert.equal(resolveSpeed(member.ref.get(none)), 100);
});

test("Clearing summoned buffs restores healing and stops HP loss while ground pursuit continues", () => {
    const hooks = leithanienBond({ stacks: () => 10, isBeneficiary: () => false });
    const summon = summonWithBond(battle(), measure, hooks);
    const injured = advanceTo(summon.state, 31);
    const clean = clear(injured, summon.ref);
    const enemy = target(clean, [6, 1]);
    const later = advanceTo(enemy.state, 90);
    const self = summon.ref.get(later);
    assert.equal(self.vitality.health.hp, 1997.5);
    assert.equal(healing(self)(later)(self), true);
    assert.equal(resolveAttack(later, self), 450);
    const lost = remove(later, enemy.ref, { reason: "DEATH", killer: null });
    assert.ok(summon.ref.get(advanceTo(lost, 130)).position[0] > 2.25);
});
