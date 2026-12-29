import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { toolVersion } from "../../vendor/stronghold/tools/versions/runtime.mjs";
import { FAMILY_NAMES, scenariosOf } from "../../vendor/stronghold/tools/golden.mjs";
import { getData } from "../../vendor/stronghold/server/data.js";
import { DataSource } from "../../vendor/stronghold/server/sim/simdata.js";
import { createEnemyResolver } from "../../dist/content/level/enemy.js";
import { step } from "../../dist/core/battle/index.js";
import { resolveAttack } from "../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../test/helpers/battle.js";
import { advanceUntil, near, placeOperator, target } from "../../test/helpers/scenario.js";
import { tables } from "../../test/helpers/tables.js";
import { enemyDatabase } from "../../test/helpers/enemy-database.js";

const data = getData();
const source = new DataSource(data, null);
const operators = new Map();
const root = "src/content/operators";
for (const path of readdirSync(root, { recursive: true })) {
    if (!path.endsWith("/parameters.ts")) continue;
    const text = readFileSync(root + "/" + path, "utf8");
    const id = text.match(/export const operatorId = "(char_\w+)"/)?.[1];
    if (id) operators.set(id, "../../dist/content/operators/" + dirname(path) + "/");
}

async function assemble(record) {
    const path = operators.get(record.charId);
    const { resolve } = await import(path + "parameters.js");
    const { create } = await import(path + "unit.js");
    const { status, module } = record.raw;
    const parameters = resolve({
        elite: status.phase, level: status.level, potential: record.loadout.potential, trust: 100,
        skillIndex: record.loadout.skillIndex, skillLevel: status.skillLevel,
        module: module?.id && module.level > 0 ? { id: module.id, level: module.level } : null,
    }, tables);
    const definition = create(parameters);
    assert.equal(definition.skill?.definition.id, record.skill?.id);
    return definition;
}

const families = Object.fromEntries(FAMILY_NAMES.map(name => [name, scenariosOf(name)]));
console.log(toolVersion, Object.fromEntries(FAMILY_NAMES.map(name => [name, families[name].length])));
const pieces = families.roster.flatMap(s => s.players.flatMap(p => p.units));
const records = pieces.filter(u => u.kind === "chess").map(u => source.getChess(u.chessId, u));
const missing = new Map();
const rejected = new Map();
let started = 0;
for (const record of records) {
    if (!operators.has(record.charId)) {
        missing.set(record.charId, record.name);
        continue;
    }
    let unit;
    try {
        unit = await assemble(record);
    } catch (error) {
        if (!(error instanceof RangeError) || !error.message.startsWith("unsupported module ")) throw error;
        rejected.set(error.message, (rejected.get(error.message) ?? 0) + 1);
        continue;
    }
    const host = placeOperator(battle([], { rows: 9, columns: 11 }), unit, [4, 4]);
    const state = step(host.state, []);
    assert.equal(host.ref.get(state)?.lifecycle, "ACTIVE");
    started++;
}
console.log({ chess: records.length, characters: new Set(records.map(r => r.charId)).size,
    started, missing: Object.fromEntries(missing), rejected: Object.fromEntries(rejected),
    otherPieces: pieces.length - records.length });

const resolveEnemy = createEnemyResolver(enemyDatabase);
const spawns = families.roster.flatMap(s => s.spawns);
for (const extra of [false, true]) {
    const ids = new Set(spawns.filter(s => Number.isInteger(s.actionIndex) !== extra).map(s => s.enemyKey));
    const failures = [];
    for (const id of ids) {
        try {
            resolveEnemy({ id, level: 0, overwrittenData: null });
        } catch (error) {
            failures.push([id, error.message]);
        }
    }
    console.log(extra ? "Additional spawns" : "Round actions", { ids: ids.size, resolved: ids.size - failures.length });
    if (process.argv.includes("--details")) console.table(failures);
}

if (data.config.season === "act2autochess") {
    let verified = 0;
    for (const piece of Object.values(data.chess).filter(c => c.charId === "char_4026_vulpis")) {
        const modules = piece.isGolden ? ["none", "uniequip_002_vulpis", "uniequip_003_vulpis"] : [null];
        for (const moduleId of modules) {
            for (let skillIndex = 0; skillIndex < 3; skillIndex++) {
                const record = source.getChess(piece.chessId, { moduleId, skillIndex, potential: 6 });
                assert.equal(record.loadout.moduleId, moduleId);
                assert.equal(record.loadout.skillIndex, skillIndex);
                const host = placeOperator(battle(), await assemble(record), [3, 1]);
                const foe = target(host.state, [4, 1]);
                const damage = s => s.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === foe.ref.id);
                const state = advanceUntil(foe.state, s => damage(s).length > 0, 100);
                const hits = damage(state);
                assert.deepEqual(hits.map(h => h.damageType).sort(), ["ARTS", "PHYSICAL"]);
                assert.equal(hits[0].tick, hits[1].tick);
                const attack = resolveAttack(state, host.ref.get(state));
                near(hits.find(h => h.damageType === "ARTS").amount, attack * record.talents[0].bb.atk_scale);
                near(10000 - foe.ref.get(state).vitality.health.hp, hits[0].amount + hits[1].amount);
                verified++;
            }
        }
    }
    assert.equal(verified, 12);
    console.log("Vulpisfoglia first hits", verified);
}
