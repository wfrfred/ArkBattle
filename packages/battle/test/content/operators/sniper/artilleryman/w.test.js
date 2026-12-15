// Contract: [W](../../../../../../../docs/content/operators/sniper/artilleryman/w.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { receiving, targetKilled } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { isStunned, stunImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { all, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import {
    resolveAttack,
    setAttackContribution,
    setHitRateContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { effectInitial, blockOnce } from "../../../../helpers/effect.js";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { setupW, x, block, launched, hit } from "./scenario.js";

const y = { id: "uniequip_003_cqbw", level: 3 };
const sp = (state, host) => host.get(state).skill.sp.value;
const hp = (state, target) => target.get(state).vitality.health.hp;
const move = (state, unit, position) => update(state, unit, setPosition(position));
const boost = (state, unit) =>
    update(
        state,
        unit,
        setAttackContribution({
            id: "test/extra",
            group: null,
            value: [modifier({ addition: 500 })],
        }),
    );
const strike = (state, victim, type = "PHYSICAL", power = 100) =>
    damage(state, {
        source: null,
        target: victim,
        attackHit: null,
        parameters: parameters(power, type),
    });
const mines = (state) =>
    all(state)
        .filter((unit) => unit.definition.id === "token_10008_cqbw_box")
        .map((unit) => unit.ref)
        .toArray();
const bombs = (state) =>
    projectiles
        .all(state)
        .filter((shot) => shot.definition.id === "projectile_chr_cqbw_s3")
        .toArray();

test("Y3 gains ambush independently of its attack stacks, losing only the stacks on uncancelled damage", () => {
    const w = setupW(0, y);
    const before = advanceTo(w.state, 240);
    assert.equal(resolveTaunt(before, w.ref.get(before)), 0);
    near(resolveAttack(before, w.ref.get(before)), w.attack * 1.0875);
    const ready = advanceTo(before, 241);
    assert.equal(resolveTaunt(ready, w.ref.get(ready)), -1);
    for (const type of ["PHYSICAL", "ARTS"]) {
        assert.equal(strike(before, w.ref, type).value.type, "APPLIED");
        assert.equal(strike(ready, w.ref, type).value.received.reason, "MISS");
    }
    const full = advanceTo(ready, 481);
    const attack = (state) => resolveAttack(state, w.ref.get(state));
    near(attack(full), w.attack * 1.2);
    const protectedState = install(full, w.ref, blockOnce(100), effectInitial).state;
    const cancelled = strike(protectedState, w.ref, "TRUE");
    assert.equal(cancelled.value.type, "CANCELLED");
    near(attack(cancelled.state), attack(full));
    const zeroed = update(
        cancelled.state,
        w.ref,
        setHook(receiving, {
            id: "test/absorb",
            priority: 100,
            invoke: (state, _context, pending) => ({ state, value: { ...pending, amount: 0 } }),
        }),
    );
    const cleared = strike(zeroed, w.ref, "TRUE").state;
    near(attack(cleared), w.attack);
    assert.equal(resolveTaunt(cleared, w.ref.get(cleared)), -1);
    near(attack(advanceTo(cleared, 511)), w.attack * 1.0125);
});

test("S1 stuns before the physical hit and boosts other physical hits only on stunned recipients", () => {
    const w = setupW(0, y, { potential: 5 });
    const main = target(w.state, [3, 1], {
        vitality: vitality(10000, { defense: attribute(150) }),
    });
    const immune = target(main.state, [3.8, 1]);
    let state = install(immune.state, immune.ref, stunImmunity, effectInitial).state;
    state = hit(chargeAndRequest(state, w.ref, 30));
    near(hp(state, main.ref), 10000 - (w.attack * 3.5 - 50) * 1.21);
    near(hp(state, immune.ref), 10000 - w.attack * 3.5);
    near(strike(state, main.ref, "PHYSICAL", 250).value.application.hpLoss, 121);
    near(strike(state, main.ref, "ARTS").value.application.hpLoss, 100);
    state = advanceTo(move(state, main.ref, [7, 1]), state.tick + 1);
    near(strike(state, main.ref, "PHYSICAL", 250).value.application.hpLoss, 100);
});

test("S1 waits for the shell, stops on retreat and refunds each X kill on arrival", () => {
    const w = setupW(0, x);
    const enemy = target(w.state, [3, 1], { vitality: vitality(500) });
    const shot = launched(chargeAndRequest(enemy.state, w.ref, 20), "projectile_chr_cqbw_s1");
    const other = target(move(shot.state, enemy.ref, [7, 1]), [7, 1], { vitality: vitality(500) });
    const waiting = advanceTo(
        projectiles.setMoveContribution(other.state, shot.ref, {
            id: "test/hold",
            group: null,
            value: 0,
        }),
        50,
    );
    assert.ok(w.ref.get(waiting).skill.activation);
    const interrupted = retreat(waiting, w.ref);
    assert.equal(shot.ref.get(interrupted), undefined);
    assert.equal(enemy.ref.get(interrupted), undefined);
    near(hp(interrupted, other.ref), 500);
    const state = hit(projectiles.removeMoveContribution(waiting, shot.ref, "test/hold"));
    assert.equal(enemy.ref.get(state), undefined);
    assert.equal(other.ref.get(state), undefined);
    assert.equal(sp(state, w.ref), 2);
});

test("S2 uses a free high tile, holds charge on an occupied field, and clears mines without detonation", () => {
    const w = setupW(1, null, {}, { columns: 3, rows: 2 });
    let state = w.state;
    for (let x = 0; x < 3; x++)
        for (let y = 0; y < 2; y++) {
            const pos = [x, y];
            state = updateTile(state, pos, {
                ...getTile(state.battlefield.map, pos).state,
                placement: x === 2 && y === 1 ? "RANGED" : "NONE",
                elevation: "HIGHLAND",
                passability: "FLY_ONLY",
            });
        }
    state = advanceTo(modify(state, w.ref, 8, true).state, 10);
    const [mine] = mines(state);
    assert.deepEqual(mine.get(state).position, [2, 1]);
    const charged = advanceTo(state, 350);
    assert.equal(sp(charged, w.ref), 8);
    assert.deepEqual(mines(charged), [mine]);
    assert.equal(mine.get(retreat(charged, mine)), undefined);
    assert.equal(mine.get(retreat(charged, w.ref)), undefined);
    const before = advanceTo(charged, 3608);
    assert.ok(mine.get(before));
    assert.equal(mine.get(advanceTo(before, 3609)), undefined);
});

test("A mine borrows attack on trigger but reselects ground enemies after 1.5 s, without Y penetration", () => {
    const w = setupW(1, y);
    const first = target(w.state, [3, 1]);
    let state = advanceTo(modify(first.state, w.ref, 8, true).state, 24);
    const [mine] = mines(state);
    assert.deepEqual(mine.get(state).position, [3, 1]);
    assert.ok(mine.get(state).skill.activation);
    state = move(boost(state, w.ref), first.ref, [7, 1]);
    const air = target(state, [3, 1], { layer: { type: "AIR" } });
    const next = target(air.state, [3, 1], {
        vitality: vitality(10000, { defense: attribute(200) }),
    });
    const withdrawn = advanceTo(retreat(next.state, mine), 69);
    assert.equal(hp(withdrawn, next.ref), 10000);
    assert.equal(mine.get(withdrawn), undefined);
    state = advanceTo(next.state, 68);
    assert.equal(hp(state, next.ref), 10000);
    state = advanceTo(state, 69);
    near(hp(state, next.ref), 10000 - (w.attack * 2.8 - 200) * 1.18);
    assert.ok(isStunned(state, next.ref));
    assert.equal(hp(state, first.ref), 10000);
    assert.equal(hp(state, air.ref), 10000);
    assert.equal(mine.get(state), undefined);
});

test("The mine's own X grants its owner one SP per kill and scales only blocked damage", () => {
    const w = setupW(1, x);
    const first = target(w.state, [5, 1], { blockable: { volume: 1, restrictions: [] } });
    const state = advanceTo(modify(first.state, w.ref, 8, true).state, 25);
    const victim = target(state, [6.25, 1], { vitality: vitality(100) });
    const result = advanceTo(block(victim.state, first.ref), 70);
    near(hp(result, first.ref), 10000 - w.attack * 2.8 * 1.1 * 1.24);
    assert.equal(victim.ref.get(result), undefined);
    assert.equal(sp(result, w.ref), 1);
});

test("D12 locks absolute HP before release and detonates independent moving carriers on disappearance, death and timeout", () => {
    const w = setupW(2, null, { skillLevel: 7 });
    let state = w.state;
    const foes = [];
    for (let i = 0; i < 4; i++) {
        const foe = target(state, [2 + i, 1], { vitality: vitality(10000 + i * 1000) });
        foes.push(foe.ref);
        state = foe.state;
    }
    const late = target(chargeAndRequest(state, w.ref, 45), [2, 1], { vitality: vitality(30000) });
    state = advanceTo(late.state, 16);
    assert.equal(bombs(state).length, 3);
    state = retreat(state, w.ref);
    state = move(state, foes[0], [7, 1]);
    state = move(state, foes[1], [7, 1]);
    state = move(state, foes[3], [7, 1]);
    state = update(state, foes[1], disappear());
    near(hp(state, foes[0]), 10000 - w.attack * 2.8);
    state = move(state, foes[2], [7, 1]);
    state = strike(state, foes[2], "TRUE", 20000).state;
    near(hp(state, foes[0]), 10000 - 2 * w.attack * 2.8);
    assert.equal(bombs(state).length, 1);
    state = advanceTo(state, 105);
    near(hp(state, foes[0]), 10000 - 2 * w.attack * 2.8);
    state = advanceTo(state, 106);
    near(hp(state, foes[0]), 10000 - 3 * w.attack * 2.8);
    assert.equal(hp(state, late.ref), 30000);
});

test("D12's cached attack has no ordinary source but uses the live launcher's X and kill attribution", () => {
    const w = setupW(2, x);
    const kills = [];
    let state = update(
        w.state,
        w.ref,
        setHook(targetKilled, {
            id: "test/kills",
            priority: 0,
            invoke(state, { unit }) {
                kills.push(unit.ref);
                return { state, value: undefined };
            },
        }),
    );
    const carrier = target(state, [3, 1], { vitality: vitality(2000) });
    state = advanceTo(chargeAndRequest(carrier.state, w.ref, 40), 16);
    state = boost(move(state, carrier.ref, [7, 1]), w.ref);
    const victim = target(state, [7, 1], { blockable: { volume: 1, restrictions: [] } });
    const requests = [];
    state = update(
        block(victim.state, victim.ref),
        victim.ref,
        setHook(receiving, {
            id: "test/source",
            priority: 0,
            invoke(state, { request }, value) {
                requests.push(request);
                return { state, value };
            },
        }),
    );
    state = advanceTo(state, 105);
    const result = advanceTo(state, 106);
    near(hp(result, victim.ref), 10000 - w.attack * 3.1 * 1.1);
    assert.deepEqual(kills, [carrier.ref]);
    assert.equal(sp(result, w.ref), sp(state, w.ref) + 1);
    assert.equal(requests[0].source, null);
    assert.equal(requests[0].killer, w.ref);
    assert.equal(requests[0].attackHit, "HIT");
    const withdrawn = advanceTo(retreat(state, w.ref), 106);
    near(hp(withdrawn, victim.ref), 10000 - w.attack * 3.1);
});

test("D12 chains on direct kills without inheriting Y penetration or subsequent ATK", () => {
    const w = setupW(2, y);
    const a = target(w.state, [3, 1]);
    const b = target(a.state, [3.6, 1], { vitality: vitality(100) });
    let state = advanceTo(chargeAndRequest(b.state, w.ref, 40), 16);
    const observer = target(state, [3, 1], {
        vitality: vitality(10000, { defense: attribute(200) }),
    });
    state = advanceTo(boost(observer.state, w.ref), 31);
    state = strike(state, a.ref, "TRUE", 20000).state;
    assert.equal(b.ref.get(state), undefined);
    assert.equal(bombs(state).length, 0);
    near(hp(state, observer.ref), 10000 - 2 * (w.attack * 3.1 - 200) * 1.18);
});

test("D12 keeps the launching round's miss across W's retreat", () => {
    const w = setupW(2, y);
    const victim = target(w.state, [3, 1]);
    let state = update(
        victim.state,
        w.ref,
        setHitRateContribution("PHYSICAL", {
            id: "test/miss",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    state = advanceTo(chargeAndRequest(state, w.ref, 40), 16);
    state = advanceTo(retreat(state, w.ref), 106);
    assert.ok(isStunned(state, victim.ref));
    assert.equal(hp(state, victim.ref), 10000);
});
