// Contract: [simulated-pipe](../../../../../../docs/content/enemies/act1autochess/simulated-pipe.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { isPassionate } from "../../../../dist/content/enemies/act1autochess/reverberation/ensemble.js";
import { depress } from "../../../../dist/content/enemies/act1autochess/reverberation/resonance.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../dist/core/battle/targeting/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { combatStarted } from "../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { pay } from "../../../../dist/core/unit/capability/skill/index.js";
import { all, relocate, remove, setHook, update } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const pipe = "enemy_9021_acduml";
const enhanced = "enemy_9021_acduml_2";
const string = "enemy_9022_acdumm";
const echo = "enemy_9023_acdums";
const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
const spawn = (state, id) => spawnEnemy(state, id, "WALK", { destination: null });

function hit(state, receiver, power, type = "TRUE") {
    return deal(state, createRequest({
        source: null, target: receiver, attackHit: null, applyWay: "RANGED",
        parameters: { type, attack: { power } },
    })).state;
}

function branch() {
    const { definition } = createEnemyResolver(enemyDatabase)({ id: echo, level: 0, overwrittenData: null });
    const entry = {
        definition, mode: "WALK", atTick: 0, order: 0, offset: [0.25, 0], randomRange: [0, 0],
        plan: { startPosition: [5, 1], destination: null, checkpoints: [] },
        wait: "FINAL", statistics: "NORMAL", lifePointLoss: 1,
    };
    return battle([], { schedule: {
        waves: [], branches: { summon_enemy: { phases: [{ preDelayTicks: 0, entries: [entry] }] } },
    } });
}

test("the shifted giant box belongs to the enhanced pipe, whose death kills only the invincible string", () => {
    const point = inRange([4, 3], [{ type: "CIRCLE", offset: [0, 0], radius: 0.01 }]);
    const normal = spawn(battle(), pipe);
    assert.equal(point(normal.ref.get(normal.state)), false);
    const boss = spawn(battle(), enhanced);
    const partner = spawn(boss.state, string);
    const other = spawn(partner.state, echo);
    const struck = hit(other.state, partner.ref, 90000);
    assert.equal(partner.ref.get(struck).vitality.health.hp, 85000);
    assert.equal(point(boss.ref.get(struck)), true);
    const protectedState = hit(struck, boss.ref, 85000);
    assert.equal(boss.ref.get(protectedState).vitality.health.hp, 1);
    const after = remove(protectedState, boss.ref, { reason: "DEATH", killer: null });
    assert.equal(boss.ref.get(after), undefined);
    assert.equal(partner.ref.get(after), undefined);
    assert.ok(other.ref.get(after));
});

test("the pipe falls back to a distant ally when only Passion is present and fires three tracking shots", () => {
    const other = spawn(battle(), echo);
    const main = target(other.state, [6, 1], ally);
    const air = target(main.state, [4.2, 1], { ...ally, layer: { type: "AIR" } });
    const boss = spawn(air.state, pipe);
    const first = advanceTo(boss.state, 43);
    assert.equal(main.ref.get(first).vitality.health.hp, 9700);
    const after = advanceTo(first, 65);
    assert.equal(main.ref.get(after).vitality.health.hp, 9100);
    assert.equal(air.ref.get(after).vitality.health.hp, 9100);
    assert.equal(other.ref.get(after).vitality.health.hp, 10);
});

test("the string prioritizes Passion over a distant ally and its normal hit leaves the mode intact", () => {
    const note = spawn(battle(), echo);
    const player = target(note.state, [7, 1], ally);
    const partner = spawn(player.state, string);
    const after = advanceTo(partner.state, 25);
    assert.equal(note.ref.get(after).vitality.health.hp, 9);
    assert.ok(isPassionate(note.ref.get(after)));
    assert.equal(player.ref.get(after).vitality.health.hp, 10000);
});

test("after initial cooldown the pipe still needs 50 SP, then strikes every Depression three times", () => {
    const boss = spawn(battle(), pipe);
    const a = spawn(advanceTo(boss.state, 1400), echo);
    const b = spawn(depress(a.state, a.ref), echo);
    const other = spawn(depress(b.state, b.ref), echo);
    const player = target(other.state, [2.8, 1], { side: ally.side });
    const outside = target(player.state, [4, 1], ally);
    const before = advanceTo(outside.state, 1498);
    assert.equal(boss.ref.get(before).action.actions.get("1").execution, null);
    const after = advanceTo(before, 1580);
    assert.equal(a.ref.get(after).vitality.health.hp + b.ref.get(after).vitality.health.hp, 11);
    assert.equal(other.ref.get(after).vitality.health.hp, 10);
    assert.equal(outside.ref.get(after).vitality.health.hp, 10000);
    assert.equal(outside.ref.get(after).elemental.ep.NECROSIS, 550);
    assert.equal(player.ref.get(after).vitality.health.hp, 7300);
});

test("the string spends 25 of 35 SP and converts the struck echo before its retaliation", () => {
    const partner = spawn(battle(), string);
    const note = spawn(advanceTo(partner.state, 1100), echo);
    const player = target(relocate(note.state, note.ref, [6, 1]), [7, 1], ally);
    const drained = update(player.state, partner.ref, setHook(combatStarted, {
        id: "drain", priority: 0,
        invoke: state => ({ state: pay(state, partner.ref, 35).state, value: undefined }),
    }));
    assert.ok(isPassionate(note.ref.get(advanceTo(drained, 1180))));
    const casting = advanceTo(player.state, 1101);
    assert.equal(partner.ref.get(casting).skill.sp.value, 10);
    assert.ok(isPassionate(note.ref.get(casting)));
    const fired = advanceTo(casting, 1163);
    const after = advanceTo(remove(fired, partner.ref, { reason: "SCRIPT" }), 1180);
    assert.equal(resolveAttack(after, note.ref.get(after)), 300);
    assert.equal(note.ref.get(after).skill.sp.value, 1);
    assert.equal(player.ref.get(after).vitality.health.hp, 9850);
    assert.equal(player.ref.get(after).elemental.ep.NECROSIS, 940);
});

test("crossing below half resets the pipe timer while the string reuses the same branch independently", () => {
    const boss = spawn(branch(), enhanced);
    const partner = spawn(boss.state, string);
    const half = hit(partner.state, boss.ref, 42500);
    const low = hit(advanceTo(half, 450), boss.ref, 1);
    const notes = state => all(state).filter(unit => unit.definition.id === echo).toArray();
    const before = advanceTo(low, 1049);
    assert.equal(notes(before).length, 0);
    const first = advanceTo(before, 1052);
    const [note] = notes(first);
    assert.equal(isPassionate(note), false);
    assert.equal(resolveAttack(first, note), 300);
    assert.deepEqual(note.position, [5.25, 1]);
    assert.ok(first.schedule.waiting.final.includes(note.ref));
    assert.equal(first.statistics.pending.get(note.ref), "NORMAL");
    assert.equal(first.lifePoints.pending.get(note.ref), 1);
    const both = advanceTo(first, 1217);
    assert.deepEqual(notes(both).map(isPassionate), [false, true]);
});

test("the same dodge roll is eligible only below half HP and only against physical or Arts damage", () => {
    const boss = spawn(battle([], { rngState: 7 }), pipe);
    const half = hit(boss.state, boss.ref, 42500);
    assert.equal(boss.ref.get(hit(half, boss.ref, 200, "ARTS")).vitality.health.hp, 42400);
    const low = hit(half, boss.ref, 1);
    assert.equal(boss.ref.get(hit(low, boss.ref, 200, "ARTS")).vitality.health.hp, 42499);
    assert.equal(boss.ref.get(hit(low, boss.ref, 200)).vitality.health.hp, 42299);
});
