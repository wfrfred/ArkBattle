// Contract: [刺胄之弹](../../../../../../docs/content/enemies/act1autochess/armor-missile.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { projectileImpact, projectileLaunched } from "../../../../dist/content/common/projectiles/event.js";
import { launch } from "../../../../dist/content/enemies/act1autochess/armor-missile/launch.js";
import { resolve } from "../../../../dist/content/enemies/act1autochess/armor-missile/parameters.js";
import { isContentEvent } from "../../../../dist/core/battle/index.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import * as units from "../../../../dist/core/unit/index.js";
import { selectEnemyData } from "../../../../dist/data/enemy-database.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

const id = "enemy_9016_acstmr";
const parameters = resolve(selectEnemyData(enemyDatabase.get(id), 0));
const ally = { side: { value: "ALLY" } };
const hp = (state, ref) => ref.get(state).vitality.health.hp;

function fire() {
    const owner = target(battle(), [1, 1]);
    const victim = target(owner.state, [3, 1], ally);
    const state = launch(victim.state, owner.ref, victim.ref, parameters);
    const missile = units.all(state).find(unit => unit.definition.id === id).ref;
    const [shot] = projectiles.all(state);
    return { state, owner: owner.ref, victim: victim.ref, missile, shot: shot.ref };
}

test("the airborne follower tracks a moving target independently of its launcher", () => {
    const { state, owner, victim, missile, shot } = fire();
    const launched = state.events.find(event => isContentEvent(event, projectileLaunched));
    assert.equal(launched.payload.projectile, shot);
    assert.equal(launched.payload.source, owner);
    assert.equal(launched.payload.target, victim);
    assert.equal(projectiles.resolveTarget(state, shot.get(state)), victim);
    assert.equal(missile.get(state).definition.layer.type, "AIR");
    const flying = advanceTo(units.remove(state, owner, { reason: "SCRIPT" }), 30);
    near(missile.get(flying).position[0], 1.45);
    assert.deepEqual(missile.get(flying).position, shot.get(flying).position);
    const moved = units.relocate(flying, victim, [2, 2]);
    assert.deepEqual(launched.payload.destination, [3, 1]);
    const arrived = advanceUntil(moved, s => !shot.get(s), 80);
    assert.equal(missile.get(arrived), undefined);
    const hit = arrived.events.find(event => isContentEvent(event, projectileImpact) &&
        event.payload.projectile === shot);
    assert.deepEqual(hit.payload.position, [2, 2]);
    assert.equal(hit.payload.target, victim);
});

test("external loss is cancelled, eight ordinary hits each produce one true damage and no blast", () => {
    const { state, victim, missile, shot } = fire();
    function hit(current, nature, attackHit = null) {
        const result = deal(current, createRequest({
            source: victim, target: missile, nature, attackHit, applyWay: "RANGED",
            parameters: { type: "ARTS", attack: { power: 1000 } },
        }));
        assert.equal(result.value.type, "CANCELLED");
        return result.state;
    }

    let current = hit(state, "LOSS");
    current = hit(current, "DAMAGE", "HIT_FAILED");
    assert.equal(hp(current, missile), 8);
    current = hit(current, "DAMAGE");
    assert.ok(current.events.some(event => event.type === "DAMAGE" &&
        event.target === missile && event.damageType === "TRUE" && event.amount === 1));
    for (let remaining = 7; remaining > 0; remaining--) {
        assert.equal(hp(current, missile), remaining);
        current = hit(current, "DAMAGE");
    }
    assert.equal(missile.get(current), undefined);
    assert.equal(shot.get(current), undefined);
    assert.equal(projectiles.all(current).some(() => true), false);
});

test("losing the locked target or eliminating the projectile also removes the follower", () => {
    const { state, victim, missile, shot } = fire();
    const retreat = advanceTo(units.remove(state, victim, { reason: "RETREAT" }), 1);
    const dispel = projectiles.remove(state, shot, "ELIMINATED");
    for (const current of [retreat, dispel]) {
        assert.equal(missile.get(current), undefined);
        assert.equal(projectiles.all(current).some(() => true), false);
    }
});

test("an air blocker intercepts the missile before Boom", () => {
    const { state, missile, victim } = fire();
    const guard = target(state, [2, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.air, restrictions: [] },
    });
    const intercepted = advanceTo(guard.state, 30);
    assert.equal(missile.get(intercepted), undefined);
    assert.equal(projectiles.all(intercepted).some(() => true), false);
    assert.equal(hp(intercepted, victim), 10000);
});

test("the stationary blast hits the diagonal, refreshes stun and remembers each target for one second", () => {
    const { state, missile, victim } = fire();
    const corner = target(state, [4, 2], {
        ...ally, vitality: vitality(10000, { defense: attribute(100) }),
    });
    const later = target(corner.state, [5, 1], ally);
    const first = advanceUntil(later.state, s => !missile.get(s), 140);
    const [blast] = projectiles.all(first);
    assert.equal(blast.definition.id, "projectile_enemy_acstmr_s1");
    assert.equal(hp(first, victim), 9600);
    assert.equal(hp(first, corner.ref), 9700);
    assert.equal(hp(first, later.ref), 10000);
    assert.ok(isStunned(first, corner.ref));
    const entered = units.relocate(advanceTo(first, first.tick + 10), later.ref, [2, 1]);
    const entryHit = advanceTo(entered, first.tick + 11);
    assert.equal(hp(entryHit, later.ref), 9600);
    const second = advanceTo(entryHit, first.tick + 30);
    assert.equal(hp(second, victim), 9200);
    assert.equal(hp(second, later.ref), 9600);
    const last = advanceTo(second, first.tick + 298);
    assert.ok(blast.ref.get(last));
    const end = advanceTo(last, first.tick + 299);
    assert.equal(blast.ref.get(end), undefined);
    assert.equal(hp(end, victim), 6000);
    assert.ok(isStunned(end, victim));
    assert.equal(isStunned(advanceTo(end, first.tick + 334), victim), false);
});
