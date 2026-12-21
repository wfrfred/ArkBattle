import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createOperatorResolver } from "arkbattle/content/operators/catalog.js";
import { step } from "arkbattle/core/battle/index.js";
import { advance as block } from "arkbattle/core/battle/blocking/index.js";
import { applyAdjustment } from "arkbattle/core/battle/resource/hp/adjustment/index.js";
import { remove } from "arkbattle/core/unit/index.js";
import { cancel, modify } from "arkbattle/core/unit/capability/skill/index.js";
import { BoardPresentation } from "arkbattle-web";
import { BattleProjection } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { vitality } from "../../battle/test/helpers/attribute.js";
import { target } from "../../battle/test/helpers/scenario.js";
import { tables } from "../../battle/test/helpers/tables.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { compileFxBindings } from "../build/fx-bindings.mjs";

const bindings = name => JSON.parse(readFileSync(new URL(`../../../assets/fx-bindings/${name}.json`, import.meta.url)));
const operators = bindings("operators");
const assets = fileURLToPath(new URL("../../../assets", import.meta.url));
const compiled = compileFxBindings(assets, () => true);
const resolveEffects = id => compiled.get(`bindings/${id}.json`);
const resolveOperator = createOperatorResolver(tables);

function deploy(id, skillIndex, direction = "RIGHT") {
    const { card } = resolveOperator(id, {
        elite: 2, level: tables.characters[id].phases[2].maxLevel,
        skillIndex, skillLevel: 10, potential: 1, trust: 100, module: null,
    });
    return spawn(battle(), card.unitDefinition, [1, 1], {
        occupancy: { tile: [1, 1], direction },
        facing: { direction: "RIGHT" },
    });
}

function firstImpact(initial, commands = []) {
    const board = new BoardPresentation();
    const projection = new BattleProjection(initial, board, { resolveEffects });
    let state = initial;
    for (let i = 0; i < 90; i++) {
        state = step(state, i === 0 ? commands : []);
        projection.ingest(state);
        const frame = board.frame(1);
        if (state.events.some((event) => event.type === "DAMAGE" || event.type === "HEAL")) {
            return { state, bursts: frame.bursts };
        }
        board.acknowledge(frame);
    }
    assert.fail("expected an impact");
}

test("a blocked Lord strikes at the victim's last position, a ranged shot owns its own impact", () => {
    const owner = deploy("char_140_whitew", 1);
    const near = target(owner.state, [1.5, 1], {
        vitality: vitality(1),
        blockable: { volume: 1, restrictions: [] },
    });
    const melee = firstImpact(block(near.state));
    assert.deepEqual(
        melee.bursts.filter((b) => b.source === "prefab").map((b) => [b.key, b.position]),
        [["whitew_attack_01_hit", [1.5, 1]]],
    );
    const far = firstImpact(target(owner.state, [3, 1]).state);
    assert.deepEqual(
        far.bursts
            .filter((b) => b.source === "projectileHits" || b.source === "prefab")
            .map((b) => b.source),
        ["projectileHits"],
    );
});

test("Irene's second contact after a seek continues the hit group without another release", () => {
    const owner = deploy("char_4009_irene", 1);
    const first = firstImpact(target(owner.state, [2, 1]).state);
    const second = firstImpact(first.state);
    assert.deepEqual(
        [first, second].map(({ bursts }) =>
            bursts.filter((b) => b.source === "prefab").map((b) => b.key),
        ),
        [["irene_attack_hit_01"], ["irene_attack_hit_02"]],
    );
});

test("Shu's attack and concurrent healing land on different recipients", () => {
    const owner = deploy("char_2025_shu", 2);
    const ally = target(owner.state, [1, 1], { side: { value: "ALLY" } });
    const injured = applyAdjustment(ally.state, {
        source: null,
        killer: null,
        target: ally.ref,
        delta: -5000,
    });
    const enemy = target(injured.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const ready = modify(block(enemy.state), owner.ref, 100, true).state;
    const { bursts } = firstImpact(ready, [
        { type: "SKILL", ref: owner.ref, operation: "ACTIVATE" },
    ]);
    assert.deepEqual(
        bursts.filter((b) => b.source === "prefab").map((b) => [b.key, b.target.key]),
        [
            ["shu_skill_03_hit", `unit:${ally.ref.id}`],
            ["shu_skill_03_attack_hit", `unit:${enemy.ref.id}`],
        ],
    );
});

test("entry and death bursts follow distinct events even within a single tick", () => {
    const initial = battle();
    const board = new BoardPresentation();
    const projection = new BattleProjection(initial, board, { resolveEffects });
    const rank = { value: "NORMAL" };
    const definition = { id: "enemy_9027_acfnca", rank };
    const first = target(step(initial, []), [1, 1], definition);
    const second = target(first.state, [2, 1], definition);
    const ordinary = target(second.state, [3, 1], { id: "ordinary", rank });
    const silent = target(ordinary.state, [4, 1], { id: "enemy_9014_acstma", rank });
    let ended = remove(silent.state, first.ref, { reason: "EXIT" });
    for (const ref of [second.ref, ordinary.ref, silent.ref]) {
        ended = remove(ended, ref, { reason: "DEATH", killer: null });
    }
    projection.ingest(ended);
    assert.deepEqual(board.frame(1).bursts.map(b => [b.key, b.position]), [
        ["enemy_acfnca_birth_01", [1, 1]],
        ["enemy_acfnca_birth_01", [2, 1]],
        ["enemy_acfnca_die_01", [2, 1]],
        ["ENEMY", [3, 1]],
    ]);
    projection.reset(ended);
    assert.deepEqual(board.frame(1).bursts, []);
});

test("a shared skill keeps the buff prefab selected by each operator", () => {
    const defense = id => resolveEffects(id).skills["skcom_def_up[3]"].sustained.map(effect => effect.prefab);
    assert.deepEqual(defense("char_311_mudrok"), ["mudrok_skill_01_buff"]);
    assert.deepEqual(defense("char_325_bison"), ["common_ignite_defense"]);
});

test("a skill-wide buff follows its caster only when the ability has no target selector", () => {
    const effects = (id, skill) => resolveEffects(id)?.skills?.[skill]?.sustained?.map(e => e.prefab) ?? [];
    assert.ok(effects("char_322_lmlee", "skchr_lmlee_3").includes("lmlee_skill_03_range"));
    assert.deepEqual(effects("char_4139_papyrs", "skchr_papyrs_2"), []);
});

test("Calcification binds the field and caster effects without putting the enemy debuff on Saria", () => {
    const skill = resolveEffects("char_202_demkni").skills.skchr_demkni_3;
    assert.deepEqual(skill.sustained.map(effect => [effect.prefab, effect.mount.spawn]), [
        ["demkni_skill_03_range", "GROUND_CENTER"],
        ["demkni_skill_03_self", "FOOT_POINT"],
    ]);
});

test("Archetto's extra flash is confined to the upper slot, with no fallback for empty slots", () => {
    function windup(direction, position) {
        const owner = deploy("char_332_archet", 1, direction);
        const { state } = target(owner.state, position);
        const board = new BoardPresentation();
        const projection = new BattleProjection(state, board, { resolveEffects });
        projection.ingest(step(state, []));
        return board.frame(1).attachments.map(effect => effect.effect);
    }
    assert.deepEqual(windup("RIGHT", [2, 1]), ["archet_attack_01_start"]);
    assert.deepEqual(windup("UP", [1, 2]), ["archet_attack_01_start", "archet_attack_01_start_02"]);
});

test("Suzuran S3 survives a seek without Spine and releases all layers on cancellation", () => {
    const owner = deploy("char_358_lisa", 2);
    const board = new BoardPresentation();
    const projection = new BattleProjection(owner.state, board, { resolveEffects });
    const ready = modify(owner.state, owner.ref, 100, true).state;
    const active = step(ready, [{ type: "SKILL", ref: owner.ref, operation: "ACTIVATE" }]);
    projection.ingest(active);
    const layers = () => board.frame(1).attachments.map(layer => layer.effect);
    const expected = ["lisa_skill_03_buff", "lisa_skill_03_buff_02", "lisa_skill_03_range"];
    assert.deepEqual(layers(), expected);
    const resumed = step(active, []);
    projection.reset(resumed);
    assert.deepEqual(layers(), expected);
    const ended = cancel(resumed, owner.ref.get(resumed).skill.activation.ref);
    projection.ingest(step(ended, []));
    assert.deepEqual(layers(), []);
});

test("interrupting a windup stops its delayed particles even after delivery", () => {
    const owner = deploy("char_180_amgoat", 2);
    const state = target(owner.state, [2, 1]).state;
    const board = new BoardPresentation();
    const projection = new BattleProjection(state, board, { resolveEffects });
    const attack = step(state, []);
    projection.ingest(attack);
    const opening = board.frame(1);
    const burst = opening.bursts.find(b => b.key === "amgoat_attack_01_start");
    board.acknowledge(opening);
    const ready = modify(attack, owner.ref, 100, true).state;
    projection.ingest(step(ready, [{ type: "SKILL", ref: owner.ref, operation: "ACTIVATE" }]));
    assert.deepEqual(board.frame(1).stoppedBursts, [burst.sequence]);
});

test("Meteorite S2 fires separate windup and release effects without replaying them on seek", () => {
    const owner = deploy("char_219_meteo", 1);
    let state = target(owner.state, [2, 1]).state;
    const board = new BoardPresentation();
    const projection = new BattleProjection(state, board, { resolveEffects });
    const flashes = () => board.frame(1).bursts.filter(b => b.source === "prefab").map(b => b.key);
    state = step(modify(state, owner.ref, 100, true).state,
        [{ type: "SKILL", ref: owner.ref, operation: "ACTIVATE" }]);
    projection.ingest(state);
    while (state.tick < 60 && !state.events.some(event => event.type === "ACTION_RELEASED")) {
        assert.deepEqual(flashes(), ["meteo_skill_02_start"]);
        state = step(state, []);
        projection.ingest(state);
    }
    assert.deepEqual(flashes(), ["meteo_skill_02_start", "meteo_skill_01_start"]);
    projection.reset(state);
    assert.deepEqual(flashes(), []);
});

test("Blue Poison S2 binds the impact to the projectile and its hit point", () => {
    const { effects } = operators.char_129_bluep.modes.S2.attack;
    const shot = effects.find(effect => effect.projectileKey);
    const { onHit } = bindings("projectiles")[shot.projectileKey];
    assert.equal(shot.mount, "MUZZLE");
    assert.deepEqual(effects.flatMap(effect => effect.hit ?? []), []);
    assert.deepEqual(onHit, ["common_hit_01"]);
    assert.equal(bindings("mounts")[onHit[0]].spawn, "HIT_POINT");
});

test("only the branch targeting Reverberation has a cast effect", () => {
    const { actions } = bindings("enemies").enemy_9022_acdumm.modes.Default;
    const [special, normal] = actions["normal-attack"].children;
    const cast = branch => branch.effects.flatMap(effect => effect.cast ?? []);
    assert.equal(special.trigger.enemyKey, "enemy_9023_acdums");
    assert.equal(cast(special)[0].startEvent, "ON_CAST_START");
    assert.deepEqual(cast(normal), []);
});
