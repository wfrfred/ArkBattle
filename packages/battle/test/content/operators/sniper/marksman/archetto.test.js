// Contract: [空弦](../../../../../../../docs/content/operators/sniper/marksman/archetto.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/archetto/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/marksman/archetto/unit.js";
import { resolve as greythroat } from "../../../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import { create as partner } from "../../../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import {
    setAttackContribution,
    setHitRateContribution,
    resolveAttack,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveForwardExtend } from "../../../../../dist/core/unit/capability/range/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { update, remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const config = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const x = { id: "uniequip_003_archet", level: 3 };
const air = { layer: { type: "AIR" } };
function setup(skillIndex, options = {}) {
    const parameters = resolve({ ...config, skillIndex, ...options }, tables);
    return {
        ...placeOperator(battle(), create(parameters), [1, 1]),
        attack: parameters.attributes.attack,
    };
}
const loss = (state, unit) => 10000 - unit.ref.get(state).vitality.health.hp;
const sp = (state, unit) => unit.ref.get(state).skill.sp.value;
const released = (state) => state.events.some((event) => event.type === "ACTION_RELEASED");
const miss = setHitRateContribution("PHYSICAL", {
    id: "test/miss",
    group: null,
    value: [modifier({ finalScaler: 0 })],
});

test("S1 scatters from impact to the nearest three other targets in separate flights", () => {
    const host = setup(0);
    const main = target(host.state, [4, 1]);
    const fired = advanceUntil(skills.modify(main.state, host.ref, 3, false).state, released, 20);
    const a = target(fired, [4.4, 1]);
    const b = target(a.state, [4.8, 1]);
    const c = target(b.state, [5.2, 1]);
    const farther = target(c.state, [5.4, 1], air);
    const impact = advanceUntil(farther.state, (s) => loss(s, main) > 0, 12);
    near(loss(impact, main), host.attack * 2.3);
    assert.equal(loss(impact, a), 0);
    const first = advanceUntil(impact, (s) => loss(s, a) > 0, 5);
    assert.equal(loss(first, c), 0);
    const end = advanceTo(first, first.tick + 8);
    for (const unit of [a, b, c]) near(loss(end, unit), host.attack * 1.8);
    assert.equal(loss(end, farther), 0);
});

test("S1 fragments use only the current replacement ability's hit sample", () => {
    const host = setup(0);
    const main = target(host.state, [4, 1], air);
    const other = target(main.state, [4.5, 1]);
    const charged = skills.modify(other.state, host.ref, 3, false).state;
    const fired = advanceUntil(update(charged, host.ref, miss), released, 20);
    const [arrow] = projectiles.all(fired);
    const slowed = projectiles.setMoveContribution(fired, arrow.ref, {
        id: "test/slow",
        group: null,
        value: 0.4,
    });
    const normal = advanceTo(slowed, 44);
    assert.equal(loss(normal, main), 0);
    near(loss(normal, other), host.attack * 1.8);
    const again = advanceTo(skills.modify(advanceTo(slowed, 30), host.ref, 3, true).state, 44);
    assert.equal(loss(again, other), 0);
});

test("S2 spends one charge and picks each next target while earlier damage continues", () => {
    const host = setup(1, { module: x });
    const charged = skills.modify(host.state, host.ref, 27, false).state;
    assert.equal(skills.request(charged, host.ref.get(charged).skill.ref).value, false);
    const first = target(charged, [4, 1], air);
    const second = target(first.state, [4.8, 1]);
    const requested = skills.request(second.state, host.ref.get(second.state).skill.ref);
    assert.equal(requested.value, true);
    const cast = requested.state;
    assert.equal(sp(cast, host), 18);
    const impact = advanceUntil(cast, (s) => loss(s, first) > 0, 30);
    near(loss(impact, first), host.attack * 1.4 * 1.1);
    const buffed = update(
        impact,
        host.ref,
        setAttackContribution({
            id: "test/atk",
            group: null,
            value: [modifier({ addition: 100 })],
        }),
    );
    const third = target(buffed, [5.5, 1]);
    const fourth = target(third.state, [6.4, 1], air);
    const fifth = target(fourth.state, [7, 1]);
    const next = advanceUntil(fifth.state, (s) => loss(s, second) > 0, 6);
    const scale = (host.attack + 100) * 1.4;
    near(loss(next, second), scale);
    near(loss(next, first), host.attack * 1.4 * 1.1);
    const end = advanceUntil(next, (s) => loss(s, second) > 3.5 * scale, 15);
    near(loss(end, first), (host.attack * 1.4 + 4 * scale) * 1.1);
    near(loss(end, second), 4 * scale);
    near(loss(end, third), 3 * scale);
    near(loss(end, fourth), 2 * scale * 1.1);
    near(loss(end, fifth), scale);
    assert.equal(sp(end, host), 18);
});

test("S2 can relay from a lost input position without transferring its five hits", () => {
    const host = setup(1);
    const main = target(host.state, [4, 1]);
    const cast = chargeAndRequest(main.state, host.ref, 9);
    const lost = remove(cast, main.ref, { reason: "DEATH", killer: null });
    const other = target(lost, [5, 1]);
    const landed = advanceUntil(other.state, (s) => loss(s, other) > 0, 40);
    const end = advanceTo(remove(landed, host.ref, { reason: "DEATH", killer: null }), 46);
    near(loss(end, other), host.attack * 1.4 * 4);
});

test("S3 locks the pair on the first of three releases and keeps the original hit roll", () => {
    const host = setup(2);
    const main = target(host.state, [5, 1]);
    let state = chargeAndRequest(main.state, host.ref, 15);
    state = step(state, []);
    const second = target(state, [4, 1]);
    state = advanceUntil(second.state, released, 20);
    assert.equal(projectiles.all(state).toArray().length, 2);
    state = remove(state, second.ref, { reason: "DEATH", killer: null });
    const newcomer = target(update(state, host.ref, miss), [3, 1], air);
    state = advanceUntil(newcomer.state, released, 8);
    state = advanceUntil(state, released, 8);
    state = advanceTo(state, state.tick + 9);
    near(loss(state, main), host.attack * 1.3 * 3);
    assert.equal(loss(state, newcomer), 0);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    assert.equal(resolveForwardExtend(host.ref.get(state)), 0);
    near(resolveAttack(state, host.ref.get(state)), host.attack);
});

test("Landen Tactics gives each sniper a clock and MAR-X preserves the suppressed base phase", () => {
    const host = setup(1, { module: x });
    const ally = placeOperator(
        advanceTo(host.state, 8),
        partner(greythroat({ ...config, level: 70, skillIndex: 1 }, tables)),
        [6, 1],
    );
    const initial = sp(ally.state, ally);
    let state = advanceTo(ally.state, 62);
    assert.equal(sp(state, host), 1);
    assert.equal(sp(state, ally), initial);
    state = advanceTo(state, 74);
    assert.equal(sp(state, host), 1);
    assert.equal(sp(state, ally), initial + 1);
    state = remove(state, ally.ref, { reason: "DEATH", killer: null });
    assert.equal(sp(advanceTo(state, 131), host), 1);
    assert.equal(sp(advanceTo(state, 132), host), 2);
});

test("MAR-Y grants deployment SP separately from Iron String's one successful block", () => {
    const host = setup(1, { potential: 5, module: { id: "uniequip_002_archet", level: 2 } });
    assert.equal(sp(host.state, host), 5);
    const hp = (state) => host.ref.get(state).vitality.health.hp;
    const request = damage.createRequest({
        source: null,
        target: host.ref,
        attackHit: null,
        applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 100 } },
    });
    const blocked = damage.deal(host.state, request).state;
    assert.equal(hp(blocked), hp(host.state));
    assert.equal(sp(blocked, host), 14);
    const second = damage.deal(blocked, request).state;
    assert.equal(hp(second), hp(host.state) - 100);
    assert.equal(sp(second, host), 14);
});
