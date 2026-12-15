// Contract: [圣聆初雪](../../../../../../../docs/content/operators/caster/phalanx-caster/pramanix-the-prerita.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spread } from "../../../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/tiles.js";
import { tokenId } from "../../../../../dist/content/operators/caster/phalanx-caster/pramanix-the-prerita/parameters.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isAttracted, isCold, isFrozen } from "../../../../../dist/core/effects/abnormal/index.js";
import { healFree, undead } from "../../../../../dist/core/effects/protection/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { resolve } from "../../../../../dist/core/unit/attribute.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { disappear, appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { finish, modify, operate } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deployPramanix, hp, walker } from "./scenario.js";

function speed(state, enemy) {
    const unit = enemy.get(state);
    return resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
}
function move(state, enemy, position) {
    return advanceTo(update(state, enemy, setPosition(position)), state.tick + 1);
}
function isContact(effect) {
    return effect.definition.id === "pramanix-the-prerita/snow-contact";
}
function suppressContact(state, enemy) {
    return effects.setEnableRestriction(state, enemy, {
        id: "suppress-snow",
        group: null,
        value: { allows: (_, { self }) => !isContact(self) },
    });
}

test("physical departures consume only the old tile, disappearance and loss of eligibility leave snow intact", () => {
    const { state, p, ref } = deployPramanix(0);
    const enemy = walker(state, [3, 1]);
    const first = advanceTo(enemy.state, 1);
    near(hp(first, enemy.ref), 100000 - p.attributes.attack * 1.03);
    near(speed(first, enemy.ref), 0.88);
    const crossed = move(first, enemy.ref, [4, 1]);
    near(hp(crossed, enemy.ref), 100000 - 2 * p.attributes.attack * 1.03);
    near(speed(move(crossed, enemy.ref, [3, 1]), enemy.ref), 1);
    const gone = update(first, enemy.ref, disappear());
    near(speed(gone, enemy.ref), 1);
    const returned = advanceTo(update(gone, enemy.ref, appear([4, 1])), 2);
    near(speed(move(returned, enemy.ref, [3, 1]), enemy.ref), 0.88);
    const hidden = effects.install(first, enemy.ref, invisible, effectInitial);
    const suppressed = advanceTo(hidden.state, 16);
    near(speed(suppressed, enemy.ref), 1);
    const restored = advanceTo(effects.remove(suppressed, hidden.value), 31);
    near(speed(restored, enemy.ref), 0.88);
    near(hp(restored, enemy.ref), hp(first, enemy.ref));
    const left = move(hidden.state, enemy.ref, [7, 1]);
    const visible = effects.remove(left, hidden.value);
    near(speed(move(visible, enemy.ref, [3, 1]), enemy.ref), 0.88);
    near(speed(remove(first, ref, { reason: "RETREAT" }), enemy.ref), 1);
});

test("suppression keeps one snow contact and restores its latest layers only while still on the tile", () => {
    const enemy = walker(deployPramanix(0).state, [3, 1]);
    const first = advanceTo(enemy.state, 1);
    const contacts = (state) => effects.forHost(state, enemy.ref).filter(isContact).toArray();
    const restore = (state) => effects.removeEnableRestriction(state, enemy.ref, "suppress-snow");
    const deeper = advanceTo(suppressContact(first, enemy.ref), 151);
    near(speed(deeper, enemy.ref), 1);
    assert.equal(contacts(deeper).length, 1);
    assert.equal(contacts(deeper)[0].ref, contacts(first)[0].ref);
    const resumed = restore(deeper);
    near(speed(resumed, enemy.ref), 0.76);
    near(hp(advanceTo(resumed, 152), enemy.ref), hp(first, enemy.ref));
    near(speed(move(resumed, enemy.ref, [7, 1]), enemy.ref), 1);

    const left = move(deeper, enemy.ref, [7, 1]);
    assert.equal(contacts(left).length, 0);
    near(speed(move(restore(left), enemy.ref, [3, 1]), enemy.ref), 0.76);
    const gone = update(deeper, enemy.ref, disappear());
    assert.equal(contacts(gone).length, 0);
});

test("consuming shared snow clears the other walker in the same tick in either order", () => {
    const first = walker(deployPramanix(0).state, [3, 1]);
    const second = walker(first.state, [3, 1]);
    const together = advanceTo(second.state, 1);
    for (const [leaving, staying] of [
        [first.ref, second.ref],
        [second.ref, first.ref],
    ]) {
        near(speed(together, staying), 0.88);
        near(speed(move(together, leaving, [7, 1]), staying), 1);
    }
});

test("S1 casts empty with a charge left, carries snow exactly five tiles and hits air at release", () => {
    const { state, ref, p } = deployPramanix(0, { columns: 11 });
    const active = chargeAndRequest(state, ref, 12);
    assert.equal(ref.get(active).skill.sp.value, 12);
    const nearEdge = walker(active, [9, 1]);
    const beyond = walker(nearEdge.state, [10, 1]);
    near(speed(advanceTo(beyond.state, 38), nearEdge.ref), 1);
    const interrupted = finish(beyond.state, ref.get(beyond.state).skill.activation.ref);
    near(speed(advanceTo(interrupted, 62), nearEdge.ref), 1);
    const cast = advanceTo(beyond.state, 62);
    near(speed(cast, nearEdge.ref), 0.88);
    near(speed(cast, beyond.ref), 1);
    const air = target(active, [3, 1], { layer: { type: "AIR" } });
    near(hp(advanceTo(air.state, 23), air.ref), 10000);
    const hit = advanceTo(air.state, 24);
    near(hp(hit, air.ref), 10000 - p.attributes.attack * 5.2 * 1.03);
    assert.ok(isCold(hit, air.ref));
});

test("S1 pushes a walking target parallel to deployment", () => {
    const { state, ref } = deployPramanix(0);
    const enemy = walker(state, [2, 2], {
        shiftable: {
            massLevel: attribute(0),
            restrictions: [],
            body: {
                mass: 1,
                frictionFactor: 0,
                shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
            },
        },
    });
    const hit = advanceTo(chargeAndRequest(enemy.state, ref, 0), 27);
    const [x, y] = enemy.ref.get(hit).position;
    assert.ok(x > 2);
    near(y, 2);
});

test("S2 applies its periodic damage and exit cold only while active", () => {
    const { state, ref, p } = deployPramanix(1);
    const enemy = walker(modify(state, ref, 45, false).state, [3, 1]);
    const initial = advanceTo(enemy.state, 25);
    assert.equal(ref.get(initial).skill.activation, null);
    const active = advanceTo(initial, 31);
    near(hp(initial, enemy.ref) - hp(active, enemy.ref), p.attributes.attack * 0.2 * 1.03);
    assert.ok(isCold(move(active, enemy.ref, [7, 1]), enemy.ref));
    const suppressed = advanceTo(suppressContact(initial, enemy.ref), 31);
    near(hp(suppressed, enemy.ref), hp(initial, enemy.ref));
    assert.ok(!isCold(move(suppressed, enemy.ref, [7, 1]), enemy.ref));
    const stopped = operate(active, ref.get(active).skill.activation.ref, "STOP").state;
    near(hp(advanceTo(stopped, 62), enemy.ref), hp(stopped, enemy.ref));
    assert.ok(!isCold(move(stopped, enemy.ref, [7, 1]), enemy.ref));
});

test("S2 merges full neighbors and allocates the twentieth outside tile by distance, row and column", () => {
    const { state, ref } = deployPramanix(1, { columns: 30, rows: 6 });
    const cells = new Map();
    for (let x = 9; x < 28; x++) cells.set(x + ",1", { tile: [x, 1], layers: 1 });
    const area = [
        [3, 2],
        [1, 2],
    ];
    for (const tile of area) cells.set(tile.toString(), { tile, layers: 5 });
    const result = spread(state, ref.get(state), cells, area, 5, 20);
    assert.equal(result.size, 22);
    assert.equal(result.get("1,1").layers, 1);
    const merged = spread(state, ref.get(state), cells, [...area, [2, 2]], 5, 20);
    assert.equal(merged.get("2,2").layers, 2);
});

test("a full END waits for the next snow pulse and a vacant occupant, then stays guarded until the owner leaves", () => {
    const tile = [3, 1];
    const map = { ...battle().battlefield.map, markers: [{ type: "END", position: tile }] };
    const { state, ref } = deployPramanix(1, { map });
    const active = chargeAndRequest(state, ref, 45);
    const full = advanceTo(active, 601);
    const occupant = (state) => at(state.battlefield, tile)?.occupant;
    assert.ok(!occupant(full));
    const blocker = target(
        full,
        tile,
        { side: { value: "ALLY" }, occupancy: { slot: "OCCUPANT" } },
        { occupancy: { tile, direction: null } },
    );
    const blocked = advanceTo(blocker.state, 751);
    assert.equal(occupant(blocked), blocker.ref);
    const protectedState = advanceTo(remove(blocked, blocker.ref, { reason: "RETREAT" }), 901);
    const guard = occupant(protectedState);
    assert.equal(guard.get(protectedState).definition.id, tokenId);
    near(hp(protectedState, guard), 3500);
    assert.equal(guard.get(protectedState).definition.blocker.capacity, 3);
    assert.ok(effects.forHost(protectedState, guard).some((e) => e.definition === healFree));
    const stopped = operate(
        protectedState,
        ref.get(protectedState).skill.activation.ref,
        "STOP",
    ).state;
    assert.equal(occupant(stopped), guard);
    assert.equal(guard.get(remove(stopped, ref, { reason: "RETREAT" })), undefined);
    const killed = damage(protectedState, {
        source: null,
        target: guard,
        attackHit: null,
        parameters: parameters(4000, "TRUE"),
    }).state;
    assert.ok(!occupant(killed));
    assert.ok(occupant(advanceTo(killed, 1951)));
});

test("S3 attracts once after Begin and swaps the one snowfall clock back on shutdown", () => {
    const { state, ref } = deployPramanix(2, {}, null);
    const position = [4, 2];
    const route = {
        plan: {
            startPosition: position,
            checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 500, timer: null }],
            destination: null,
        },
        offset: [0, 0],
    };
    const enemy = walker(state, position, { route: { alwaysCheckCurrentPoint: true } }, { route });
    const start = chargeAndRequest(enemy.state, ref, 8);
    assert.ok(!isAttracted(advanceTo(start, 10), enemy.ref));
    const active = advanceTo(start, 11);
    assert.ok(isAttracted(active, enemy.ref));
    const sealed = deployPramanix(
        2,
        {
            map: {
                ...battle().battlefield.map,
                blockEdges: ["UP", "RIGHT", "DOWN", "LEFT"].map((direction) => ({
                    position: [3, 1],
                    direction,
                    blockMask: "ALL",
                })),
            },
        },
        null,
    );
    const other = walker(
        sealed.state,
        position,
        { route: { alwaysCheckCurrentPoint: true } },
        { route },
    );
    const attempt = advanceTo(chargeAndRequest(other.state, sealed.ref, 8), 11);
    assert.ok(!isAttracted(attempt, other.ref));
    const late = walker(active, [3, 1]);
    near(speed(advanceTo(late.state, 55), late.ref), 1);
    const snow = advanceTo(late.state, 56);
    near(speed(snow, late.ref), 0.88);
    const end = finish(snow, ref.get(snow).skill.activation.ref);
    near(speed(advanceTo(end, 210), late.ref), 0.88);
    near(speed(advanceTo(end, 240), late.ref), 0.76);
});

test("the blessing chills the actual attacker, waits out undead and spends one rescue despite healFree", () => {
    const { state, ref, p } = deployPramanix(0);
    const enemy = target(state, [3, 1]);
    const denied = effects.install(enemy.state, ref, healFree, effectInitial).state;
    const strike = (s, n) =>
        damage(s, {
            source: enemy.ref,
            target: ref,
            attackHit: null,
            parameters: parameters(n, "TRUE"),
        }).state;
    assert.ok(isCold(strike(denied, 10), enemy.ref));
    const protectedState = effects.install(denied, ref, undead, effectInitial);
    const first = strike(protectedState.state, 10000);
    near(hp(first, ref), 1);
    const saved = strike(effects.remove(first, protectedState.value), 10000);
    near(hp(saved, ref), p.attributes.maxHp);
    near(resolveResistance(saved, ref.get(saved)), p.attributes.resistance + 20);
    assert.ok(isFrozen(saved, ref) && isFrozen(saved, enemy.ref));
    const recovered = advanceTo(saved, 121);
    assert.ok(!isFrozen(recovered, ref) && isFrozen(recovered, enemy.ref));
    assert.equal(ref.get(strike(recovered, 10000)), undefined);
});
