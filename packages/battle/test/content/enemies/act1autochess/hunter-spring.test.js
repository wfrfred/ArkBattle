// Contract: [“碎铳之簧”](../../../../../../docs/content/enemies/act1autochess/hunter-spring.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { startChase } from "../../../../dist/content/enemies/act1autochess/hunter-spring/chase.js";
import { deal as injure } from "../../../../dist/content/enemies/common/elemental-damage.js";
import { targetable } from "../../../../dist/content/common/capabilities.js";
import { damage, healing } from "../../../../dist/core/battle/resource/hp/index.js";
import { isBlockFree, isSilenced } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { isInvincible } from "../../../../dist/core/effects/protection/index.js";
import { relocate, remove } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

async function spawn(id, stage = "h08_02") {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const entry = level.enemyDbRefs.find((row) => row.id === id);
    assert.ok(entry);
    return spawnEnemy(battle(), id, "WALK", { ...entry, destination: null });
}

const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const sp = (state, unit) => unit.ref.get(state).skill.sp.value;
const erosion = (state, unit) => 1000 - unit.ref.get(state).elemental.ep.EROSION;
const ally = (state, position, defense = 0) => target(state, position, {
    side: { value: "ALLY" }, elemental: elemental(allyBursts),
    vitality: vitality(10000, { defense: attribute(defense) }),
});
const hunter = (state, position, taunt = 0) => target(state, position, {
    id: "enemy_9017_achunt_2", targetable: targetable("DEFAULT", "ROUTE_DISTANCE", taunt),
});

function hit(state, spring, type, power, source = null, options = {}) {
    return damage.deal(state, damage.createRequest({
        source, target: spring.ref, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } }, ...options,
    })).state;
}

test("arts barrier transfers only overflow, then full healing and EP values to one later hunter", async () => {
    const spring = await spawn("enemy_9018_actrpa");
    const left = hunter(advanceTo(spring.state, 3), [0, 1]);
    const right = hunter(left.state, [6, 1], 1);
    let state = hit(right.state, spring, "ARTS", 30000);
    near(hp(state, right), 10000);
    state = hit(state, spring, "ARTS", 1500);
    near(hp(state, spring), 2500000 - 100);
    near(hp(state, right), 9900);
    state = healing.heal(state, {
        source: null, target: spring.ref, parameters: { power: 300, multiplier: 1 },
    }).state;
    state = injure(state, null, spring.ref, "EROSION", 50);
    near(hp(state, right), 9550);
    near(hp(state, left), 10000);
    assert.ok(isBlockFree(state, spring.ref));
    assert.ok(!isSilenced(state, spring.ref));
    near(hp(hit(state, spring, "PHYSICAL", 2100), spring), 2499000);
    const restored = advanceTo(state, 753);
    near(hp(hit(restored, spring, "ARTS", 30000), spring), 2500000);
});

test("only normal physical hits trigger arts shield reduction and counter erosion", async () => {
    const spring = await spawn("enemy_9018_actrpa", "h08_02_s");
    const source = ally(spring.state, [2, 1]);
    const normal = hit(source.state, spring, "PHYSICAL", 2100, source.ref);
    const extra = hit(normal, spring, "PHYSICAL", 2100, source.ref, { attackType: "ADDITION" });
    near(hp(normal, spring), 2500000 - 100);
    near(hp(extra, spring), hp(normal, spring) - 1000);
    near(hp(extra, source), 9880);
    near(erosion(extra, source), 30);
});

test("elemental burst removes mitigation and silences until shield renewal clears attack SP", async () => {
    const spring = await spawn("enemy_9019_actrpb");
    const boss = hunter(spring.state, [5, 1]);
    const protectedState = hit(boss.state, spring, "ARTS", 1000);
    near(hp(protectedState, boss), 9960);
    const broken = injure(protectedState, null, spring.ref, "NECROSIS", 1000);
    const unshielded = hit(broken, spring, "ARTS", 1000);
    near(hp(broken, spring) - hp(unshielded, spring), 400);
    const victim = ally(unshielded, [2, 1]);
    const waiting = advanceTo(victim.state, 749);
    assert.ok(isSilenced(waiting, spring.ref));
    assert.equal(sp(waiting, spring), 4);
    const restored = advanceTo(waiting, 750);
    assert.equal(sp(restored, spring), 0);
    assert.ok(!isSilenced(restored, spring.ref));
    near(hp(restored, spring) - hp(hit(restored, spring, "ARTS", 1000), spring), 40);
});

test("count shield blocks five uncancelled hits including true damage, skipping loss and misses", async () => {
    const spring = await spawn("enemy_9020_actrpc");
    const boss = hunter(spring.state, [5, 1]);
    let state = hit(boss.state, spring, "TRUE", 50, null, { nature: "LOSS" });
    state = hit(state, spring, "TRUE", 50, null, { attackHit: "HIT_FAILED" });
    for (let i = 0; i < 5; i++) state = hit(state, spring, "TRUE", 100);
    near(hp(state, spring), 2500000 - 50);
    near(hp(state, boss), 10000);
    assert.ok(isSilenced(state, spring.ref));
    near(hp(hit(state, spring, "TRUE", 100), boss), 9900);
    near(hp(hit(advanceTo(state, 750), spring, "TRUE", 100), spring), hp(state, spring));
});

test("four attacks charge a four-hit bounce with live retargeting and constant erosion", async () => {
    const spring = await spawn("enemy_9019_actrpb", "h08_02_s");
    const main = ally(spring.state, [2, 1], 100);
    const second = ally(main.state, [3, 1]);
    const fired = advanceTo(second.state, 619);
    near(hp(fired, main), 8000);
    const late = ally(fired, [4, 1]);
    const end = advanceTo(late.state, 650);
    near(hp(end, main), 7500);
    near(hp(end, second), 10000 - 600 * (0.8 + 0.8 ** 3));
    near(hp(end, late), 10000 - 600 * 0.8 ** 2);
    near(erosion(end, second), 120);
    near(erosion(end, late), 60);
});

test("two attacks charge ten half-power bullets locked to the highest defense at startup", async () => {
    const spring = await spawn("enemy_9020_actrpc", "h08_02_s");
    const first = ally(spring.state, [2, 1], 100);
    const late = ally(advanceTo(first.state, 285), [1, 2], 150);
    const end = advanceTo(late.state, 404);
    near(hp(end, first), 10000 - 2 * 500 - 10 * 200);
    near(hp(end, late), 10000);
    assert.equal(sp(end, spring), 0);
});

test("chase cancels windup, hits once on entry and stays invincible after arrival until timeout", async () => {
    const spring = await spawn("enemy_9018_actrpa");
    const boss = hunter(spring.state, [4, 1]);
    const victim = ally(boss.state, [1, 1]);
    const started = startChase(advanceTo(victim.state, 10), spring.ref, boss.ref, 150);
    const chasing = advanceTo(hit(started, spring, "TRUE", 100), 159);
    near(hp(chasing, spring), 2500000);
    near(hp(chasing, victim), 9400);
    assert.ok(spring.ref.get(chasing).position[0] > 3);
    assert.ok(isInvincible(chasing, spring.ref));
    const done = advanceTo(chasing, 160);
    assert.ok(!isInvincible(done, spring.ref));
    assert.equal(spring.ref.get(done).route.overrides.length, 0);
    near(hp(hit(done, spring, "TRUE", 100), spring), 2499900);
});

test("trace follows the casting hunter and ends on its departure despite another hunter", async () => {
    const spring = await spawn("enemy_9020_actrpc");
    const caster = hunter(spring.state, [2, 1]);
    const other = hunter(caster.state, [0, 1], 1);
    const started = startChase(other.state, spring.ref, caster.ref, 150);
    const waiting = advanceTo(relocate(started, caster.ref, [6, 1]), 29);
    assert.ok(spring.ref.get(waiting).position[0] < 2);
    const moved = advanceTo(waiting, 65);
    assert.ok(spring.ref.get(moved).position[0] > 3);
    const done = remove(moved, caster.ref, { reason: "SCRIPT" });
    assert.ok(!isInvincible(done, spring.ref));
    assert.ok(!isSilenced(done, spring.ref));
    const victim = ally(done, spring.ref.get(done).position);
    near(hp(advanceTo(victim.state, 115), victim), 9400);
});
