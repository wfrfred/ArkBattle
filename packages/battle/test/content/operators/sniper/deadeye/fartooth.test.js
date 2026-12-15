// Contract: [远牙](../../../../../../../docs/content/operators/sniper/deadeye/fartooth.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../../../helpers/attribute.js";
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
import { spawn } from "../../../../helpers/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/deadeye/fartooth/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/deadeye/fartooth/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { damageReduction, dodge } from "../../../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import {
    resolveAttack,
    setHitRateContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRangeTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { remove, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";

const x = { id: "uniequip_002_fartth", level: 3 };
const y = { id: "uniequip_003_fartth", level: 3 };

function setup(skillIndex, module = null) {
    const parameters = resolve(
        { elite: 2, level: 90, trust: 100, potential: 5, skillIndex, skillLevel: 10, module },
        tables,
    );
    return { ...placeOperator(battle(), create(parameters), [1, 1]), parameters };
}

function protect({ state, ref }, definition) {
    return install(state, ref, definition, {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

function nextEvent(state, type) {
    return advanceUntil(
        state,
        (current) => current.events.some((event) => event.type === type),
        100,
    );
}

function hit(state) {
    return state.events.find((event) => event.type === "DAMAGE");
}

test("Focus starts on entry, ignores zero damage and renews both DEA-Y bonuses after the last injury", () => {
    const { state, ref, parameters: p } = setup(0, y);
    const injury = (current, power) =>
        damage.deal(
            current,
            damage.createRequest({
                source: null,
                target: ref,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "TRUE", attack: { power } },
            }),
        ).state;
    const protectedState = protect({ state, ref }, damageReduction("TRUE", 10));
    const zero = injury(protectedState, 10);
    near(resolveAttack(zero, ref.get(zero)), p.attributes.attack * 1.18);
    assert.equal(resolveSpeed(ref.get(zero)), 107);
    const hurt = injury(zero, 11);
    near(resolveAttack(hurt, ref.get(hurt)), p.attributes.attack);
    assert.equal(resolveSpeed(ref.get(hurt)), 100);
    const again = injury(advanceTo(hurt, 50), 11);
    const waiting = advanceTo(again, 140);
    near(resolveAttack(waiting, ref.get(waiting)), p.attributes.attack);
    const restored = advanceTo(waiting, 141);
    near(resolveAttack(restored, ref.get(restored)), p.attributes.attack * 1.18);
    assert.equal(resolveSpeed(ref.get(restored)), 107);
});

test("DEA-Y recovers on surviving normal hits, but not on dodge or during Quick Attack", () => {
    const actor = setup(0, y);
    const enemy = target(actor.state, [2, 1]);
    const first = nextEvent(enemy.state, "DAMAGE");
    const evaded = nextEvent(protect(enemy, dodge(1, ["PHYSICAL"])), "DAMAGE");
    assert.equal(actor.ref.get(first).skill.sp.value, actor.ref.get(evaded).skill.sp.value + 1);
    const second = nextEvent(first, "DAMAGE");
    assert.equal(hit(second).tick - hit(first).tick, 76);
    const active = chargeAndRequest(second, actor.ref, 100);
    const skillHit = nextEvent(active, "DAMAGE");
    assert.equal(actor.ref.get(skillHit).skill.sp.value, 0);
    const repeat = nextEvent(skillHit, "DAMAGE");
    assert.equal(hit(repeat).tick - hit(skillHit).tick, 54);
});

test("Hold Breath applies to an incoming normal shot during Quick Attack but cannot rescue a failed attack roll", () => {
    const actor = setup(0);
    const enemy = target(actor.state, [5, 1]);
    const flight = nextEvent(protect(enemy, dodge(1, ["PHYSICAL", "ARTS"])), "ACTION_RELEASED");
    assert.equal(hit(nextEvent(flight, "DAMAGE")).amount, 0);
    const active = chargeAndRequest(flight, actor.ref, 100);
    assert.equal(resolveTaunt(active, actor.ref.get(active)), -1);
    const converted = update(
        active,
        enemy.ref,
        setHook(damage.targetFormula, {
            id: "test/convert-to-arts",
            priority: 0,
            invoke: (state, _context, parameters) => ({
                state,
                value: { ...parameters, type: "ARTS" },
            }),
        }),
    );
    assert.equal(hit(nextEvent(converted, "DAMAGE")).amount, 0);
    const blind = update(
        active,
        actor.ref,
        setHitRateContribution("PHYSICAL", {
            id: "test/blind",
            group: null,
            value: [modifier({ finalScaler: 0 })],
        }),
    );
    const first = nextEvent(blind, "DAMAGE");
    near(hit(first).amount, actor.parameters.attributes.attack * (1 + 0.18 + 0.45));
    const failed = nextEvent(first, "DAMAGE");
    assert.equal(hit(failed).amount, 0);
    const ended = skills.finish(failed, skills.ref(actor.ref.get(failed).skill.activation));
    assert.equal(resolveTaunt(ended, actor.ref.get(ended)), 0);
});

test("Ally Support ranks a token's blocked target together with local enemies and keeps the released shot on unblock", () => {
    const actor = setup(1);
    const token = spawn(
        actor.state,
        {
            id: "token",
            hooks: Hooks.empty(),
            side: { value: "ALLY" },
            profession: { base: "TOKEN", sub: null, extra: [] },
            blocker: {
                capacity: 1,
                rule: blocker.ground,
                calculateOffset: blocking.calculateOffset,
                restrictions: [],
            },
        },
        [7, 1],
    );
    const remote = target(token.state, [7, 1], {
        blockable: { volume: 1, restrictions: [] },
        vitality: vitality(10000, { defense: attribute(50) }),
    });
    const local = target(remote.state, [3, 1], {
        vitality: vitality(10000, { defense: attribute(100) }),
    });
    const blocked = blocking.acquire(local.state, token.ref, remote.ref);
    const active = chargeAndRequest(blocked, actor.ref, 100);
    assert.deepEqual(resolveRangeTiles(actor.ref.get(active)), actor.parameters.range);
    const weak = target(active, [2, 1]);
    assert.equal(hit(nextEvent(weak.state, "DAMAGE")).targetUnitId, weak.ref.id);
    const flight = nextEvent(active, "ACTION_RELEASED");
    const released = remove(flight, token.ref, { reason: "EXPIRED" });
    const first = nextEvent(released, "DAMAGE");
    assert.equal(hit(first).targetUnitId, remote.ref.id);
    const second = nextEvent(first, "DAMAGE");
    assert.equal(hit(second).targetUnitId, local.ref.id);
    assert.ok(hit(second).tick - hit(first).tick < 40);
});

test("Feathershine pays after its opening, replaces vision and combines DEA-X with the original-range check at impact", () => {
    const actor = setup(2, x);
    const p = actor.parameters;
    const side = target(actor.state, [3, 2]);
    const far = target(side.state, [7, 1], {
        vitality: vitality(20000, { defense: attribute(500) }),
    });
    const startup = chargeAndRequest(far.state, actor.ref, 100);
    const waiting = advanceTo(startup, 5);
    assert.equal(actor.ref.get(waiting).skill.sp.value, p.skill.cost);
    assert.equal(resolveTaunt(waiting, actor.ref.get(waiting)), 0);
    assert.deepEqual(resolveRangeTiles(actor.ref.get(waiting)), p.range);
    const active = advanceTo(waiting, 6);
    const self = actor.ref.get(active);
    assert.equal(self.skill.sp.value, 0);
    assert.equal(self.skill.activation.startedAtTick, 5);
    assert.deepEqual(
        resolveRangeTiles(self),
        Array.from({ length: 8 }, (_, i) => [i, 0]),
    );
    const flight = nextEvent(active, "ACTION_RELEASED");
    const first = nextEvent(flight, "DAMAGE");
    assert.equal(hit(first).targetUnitId, far.ref.id);
    const base = p.attributes.attack * (1 + 0.25 + 1.4) - 500;
    near(hit(first).amount, base * 1.4 * 1.15);
    const second = nextEvent(first, "ACTION_RELEASED");
    const moved = update(second, far.ref, setPosition([2, 1]));
    near(hit(nextEvent(moved, "DAMAGE")).amount, base);
    const ended = skills.finish(second, skills.ref(self.skill.activation));
    assert.deepEqual(resolveRangeTiles(actor.ref.get(ended)), p.range);
    const normal = nextEvent(ended, "DAMAGE");
    assert.equal(hit(normal).targetUnitId, side.ref.id);
    const late = nextEvent(normal, "DAMAGE");
    assert.equal(hit(late).targetUnitId, far.ref.id);
    near(hit(late).amount, (p.attributes.attack * 1.25 - 500) * 1.15);
});
