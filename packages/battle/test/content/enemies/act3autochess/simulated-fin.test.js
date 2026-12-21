// Contract: [假想敌：鳍](../../../../../../docs/content/enemies/act3autochess/simulated-fin.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { targetable } from "../../../../dist/content/common/capabilities.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { disarm, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { Hooks } from "../../../../dist/core/hook.js";
import { lossCommitted } from "../../../../dist/core/unit/capability/vitality/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

async function spawn(stage, id) {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const entry = level.enemyDbRefs.find(row => row.id === id);
    assert.ok(entry);
    return spawnEnemy(battle(), id, "WALK", { ...entry, destination: null });
}

const guard = { blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] } };
const ally = (state, position, extra = {}) => target(state, position, {
    side: { value: "ALLY" }, elemental: elemental(allyBursts), ...extra,
});
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const neural = (state, unit) => unit.ref.get(state).elemental.ep.NEURAL;
function received(state, fin, type) {
    const hit = deal(state, createRequest({
        source: null, target: fin.ref, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power: 1000 } },
    }));
    return hp(state, fin) - hp(hit.state, fin);
}

test("blocking trades physical and arts mitigation for one empowered hit even under silence", async () => {
    const fin = await spawn("h07_10", "enemy_9037_aceel");
    const muted = install(fin.state, fin.ref, silence, effectInitial);
    const casting = advanceTo(muted.state, 20);
    near(received(casting, fin, "ARTS"), 700);
    const protectedFin = advanceTo(casting, 55);
    near(received(protectedFin, fin, "ARTS"), 420);
    near(received(protectedFin, fin, "PHYSICAL"), 240);
    near(received(protectedFin, fin, "TRUE"), 1000);
    const tank = ally(protectedFin, [1, 1], guard);
    const blocked = advanceTo(tank.state, 60);
    near(received(blocked, fin, "ARTS"), 700);
    const waiting = advanceTo(blocked, 150);
    near(hp(waiting, tank), 10000 - 750 * 1.5);
    near(neural(waiting, tank), 700);
    near(hp(advanceTo(waiting, 290), tank), hp(waiting, tank) - 750);
});

test("blocking during ShieldGen powers the first chain, then a single main-target stack extends the next", async () => {
    const fin = await spawn("h08_06_s", "enemy_9037_aceel_2");
    const hooks = Hooks.empty().set(lossCommitted, {
        id: "disarm-on-hit", priority: 0,
        invoke(battle) {
            const expiration = { type: "DEADLINE", tick: battle.tick + 3 };
            const result = install(battle, fin.ref, disarm, { ...effectInitial, expiration });
            return { state: result.state, value: undefined };
        },
    });
    const tank = ally(advanceTo(fin.state, 15), [1, 1], { ...guard, hooks });
    const next = ally(tank.state, [2, 1]);
    const last = ally(next.state, [3, 1]);
    const first = advanceTo(last.state, 100);
    near(hp(first, tank), 10000 - 750 * 1.75);
    near(hp(first, next), 10000 - 750 * 1.75 * 0.75);
    near(neural(first, next), 700);
    near(hp(first, last), 10000);
    const second = advanceTo(first, 140);
    near(hp(first, tank) - hp(second, tank), 750 * 1.2);
    near(hp(first, next) - hp(second, next), 750 * 1.2 * 0.75);
    near(hp(second, last), 10000 - 750 * 1.2 * 0.75 ** 2);
});

test("two Fins charge independently and lose their prior stacks when the main blocker changes", () => {
    const id = "enemy_9037_aceel_2";
    const left = spawnEnemy(battle(), id, "WALK", { destination: null });
    const right = spawnEnemy(left.state, id, "WALK", { destination: null });
    const tank = { side: { value: "ALLY" }, blocker: { ...guard.blocker, capacity: 2 } };
    const first = target(right.state, [1, 1], tank);
    const other = target(first.state, [1, 1], tank);
    function engage(state, unit) {
        return acquire(acquire(state, unit.ref, left.ref), unit.ref, right.ref);
    }

    const charged = advanceTo(engage(other.state, first), 200);
    near(hp(charged, first), 10000 - 2 * 750 * (1 + 1.2));
    const switched = advanceTo(engage(blocker.releaseAll(charged, first.ref), other), 350);
    near(hp(charged, other) - hp(switched, other), 2 * 750);
    const returned = advanceTo(engage(blocker.releaseAll(switched, other.ref), first), 500);
    near(hp(switched, first) - hp(returned, first), 2 * 750);
});

test("Discharge locks nearby ground targets at 24s and can be silenced", async () => {
    const fin = await spawn("h07_10_s", "enemy_9037_aceel");
    const first = ally(advanceTo(fin.state, 710), [2, 1]);
    const second = ally(first.state, [1, 0]);
    const far = ally(second.state, [3, 1]);
    const muted = install(far.state, fin.ref, silence, effectInitial);
    near(hp(advanceTo(muted.state, 810), first), 10000);
    const late = ally(advanceTo(far.state, 730), [1, 2]);
    const hit = advanceTo(late.state, 810);
    for (const unit of [first, second]) {
        near(hp(hit, unit), 10000 - 750 * 1.25);
        near(neural(hit, unit), 700);
    }
    near(hp(hit, far), 10000);
    near(hp(hit, late), 10000);
});

test("weather aims at the densest cross, then hits one current target after the first delay", async () => {
    const fin = await spawn("h08_06", "enemy_9037_aceel_2");
    const left = ally(fin.state, [4, 1]);
    const up = ally(left.state, [5, 2]);
    const down = ally(up.state, [5, 0]);
    const isolated = ally(down.state, [2, 1], {targetable: targetable("DEFAULT", "ROUTE_DISTANCE", 2)});
    const late = ally(advanceTo(isolated.state, 902), [7, 1], {targetable: targetable("DEFAULT", "ROUTE_DISTANCE", 1)});
    near(hp(advanceTo(late.state, 904), late), 10000);
    const hit = advanceTo(late.state, 910);
    near(hp(hit, late), 9250);
    near(neural(hit, late), 700);
    for (const unit of [left, up, down]) near(hp(hit, unit), 10000);
    near(hp(hit, isolated), hp(late.state, isolated));
    near(hp(advanceTo(hit, 1810), late), 8500);
});
