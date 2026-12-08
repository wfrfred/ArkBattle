// Contract: docs/architecture/content.md
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import { step } from "../../../../../dist/core/battle/step.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { spawn } from "../../../../helpers/unit.js";

const tables = await loadTables();
const base = {
    elite: 2,
    level: 70,
    potential: 1,
    trust: 100,
    module: null,
    skillLevel: 10,
    skillIndex: 0,
};
const position = [1, 1];
const caster = (config) =>
    spawn(battle(), create(resolve({ ...base, ...config }, tables)), position, {
        occupancy: { tile: position, direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
const enemy = (state, pos) =>
    spawn(
        state,
        {
            id: "enemy",
            hooks: Hooks.empty(),
            side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
            targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
            layer: { type: "AIR" },
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
            vitality: vitality(15000),
        },
        pos,
    );
function activate(state, host) {
    state = skills.modify(state, host, 100, true).state;
    const activated = skills.activate(state, host.get(state).skill.ref, null);
    assert.ok(activated.value);
    return activated.state;
}
function time(state, tick) {
    while (state.tick < tick) state = step(state, []);
    return state;
}
const slowed = (state, target) =>
    forHost(state, target).find((e) => e.definition === sluggish && e.lifecycle === "ACTIVE");

test("Earthspirit's attack buff increases projectile damage and her module extends its slow", () => {
    const { state, ref: host } = caster({
        potential: 5,
        module: { id: "uniequip_002_skgoat", level: 3 },
    });
    const target = enemy(state, [3, 1]);
    const attack = resolveAttack(state, host.get(state));
    let current = activate(target.state, host);
    assert.equal(resolveAttack(current, host.get(current)), attack * 1.8);
    while (current.tick < 75 && !slowed(current, target.ref)) current = step(current, []);
    const slow = slowed(current, target.ref);
    assert.ok(slow);
    assert.ok(target.ref.get(current).vitality.health.hp < 15000);
    current = remove(current, host, { reason: "SCRIPT" });
    current = time(current, current.tick + 45);
    assert.ok(slowed(current, target.ref));
    current = step(current, []);
    assert.equal(slowed(current, target.ref), undefined);
});
test("Quicksand stops attacks, pulses independently for each entrant, and stops emitting on skill end", () => {
    const { state, ref: host } = caster({ skillIndex: 1, skillLevel: 1, elite: 1, level: 1 });
    const first = enemy(state, [2, 1]);
    let current = activate(first.state, host);
    assert.ok(slowed(current, first.ref));
    current = time(current, 15);
    const second = enemy(current, [2, 2]);
    current = step(second.state, []);
    assert.ok(slowed(current, second.ref));
    current = time(current, 30);
    assert.equal(slowed(current, first.ref), undefined);
    assert.ok(slowed(current, second.ref));
    current = time(current, 57);
    assert.ok(slowed(current, first.ref));
    assert.equal(slowed(current, second.ref), undefined);
    assert.equal(first.ref.get(current).vitality.health.hp, 15000);
    assert.equal(second.ref.get(current).vitality.health.hp, 15000);
    current = skills.finish(current, host.get(current).skill.activation.ref);
    current = time(current, 115);
    assert.ok(
        first.ref.get(current).vitality.health.hp < 15000 ||
            second.ref.get(current).vitality.health.hp < 15000,
    );
});
test("Earthspirit's module and talent extend Quicksand sluggish across its 1.4s pulse interval", () => {
    const { state, ref: host } = caster({
        skillIndex: 1,
        skillLevel: 10,
        potential: 5,
        module: { id: "uniequip_002_skgoat", level: 3 },
    });
    const target = enemy(state, [2, 1]);
    let current = activate(target.state, host);
    assert.ok(slowed(current, target.ref));
    // Slow lasts 46 ticks while pulse interval is 42 ticks, keeping target continuously slowed.
    for (const tick of [41, 42, 46, 83, 84]) {
        current = time(current, tick);
        assert.ok(slowed(current, target.ref), `expected continuous sluggish at tick ${tick}`);
    }
});

test("Quicksand uses current attack range even though ordinary attacks are disabled", () => {
    const { state: initial, ref: host } = caster({ skillIndex: 1 });
    const target = enemy(initial, [2, 1]);
    let state = update(target.state, host, setTiles([]));
    state = activate(state, host);
    assert.equal(slowed(state, target.ref), undefined);

    state = update(state, host, setTiles([[1, 0]]));
    state = step(state, []);
    assert.ok(slowed(state, target.ref));
    assert.deepEqual(host.get(state).range.tiles, [[1, 0]]);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(target.ref.get(state).vitality.health.hp, 15000);
});

test("Earthspirit slow extension is selected by talent identity rather than slot order", () => {
    const id = "char_183_skgoat";
    const character = structuredClone(tables.characters[id]);
    const unrelated = structuredClone(character.talents[0]);
    for (const candidate of unrelated.candidates) {
        candidate.prefabKey = "2";
        candidate.blackboard = [];
    }
    character.talents.unshift(unrelated);
    const source = { ...tables, characters: { ...tables.characters, [id]: character } };
    assert.equal(resolve(base, source).slowTicks, resolve(base, tables).slowTicks);
});

test("Earthspirit releases the ordinary attack after the scaled 0.5s pre-delay", () => {
    const { state: initial, ref: host } = caster({});
    const target = enemy(initial, [3, 1]);
    let state = step(target.state, []);
    const startedAt = host.get(state).action.actions.get("normal-attack").execution.startedAtTick;
    state = time(state, startedAt + 15);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    state = step(state, []);
    assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
});
