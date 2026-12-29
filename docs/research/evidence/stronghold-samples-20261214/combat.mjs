import assert from "node:assert/strict";
import { battle } from "../../test/helpers/battle.js";
import { advanceUntil, chargeAndActivate, placeOperator, target } from "../../test/helpers/scenario.js";
import { spawn } from "../../test/helpers/unit.js";
import { tables } from "../../test/helpers/tables.js";
import { enemyDatabase } from "../../test/helpers/enemy-database.js";
import { createEnemyResolver } from "../../dist/content/level/enemy.js";
import { standardLocomotion, standardShiftable } from "../../dist/content/enemies/common/movement.js";
import { normal } from "../../dist/content/terrain/condition.js";
import { step } from "../../dist/core/battle/index.js";
import { resolve as wildMane } from "../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import { create as createWildMane } from "../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import { resolve as civilight } from "../../dist/content/operators/supporter/bard/civilight-eterna/parameters.js";
import { create as createCivilight } from "../../dist/content/operators/supporter/bard/civilight-eterna/unit.js";
import { resolve as gnosis } from "../../dist/content/operators/supporter/hexer/gnosis/parameters.js";
import { create as createGnosis } from "../../dist/content/operators/supporter/hexer/gnosis/unit.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 1, skillLevel: 4, module: null };
const field = () => battle([], { rows: 14, columns: 12, siteCondition: normal, moveMultiplier: 0.5, pushMultiplier: 0.5 });
const mane = createWildMane(wildMane({ ...profile, level: 70, skillLevel: 10 }, tables));

function pushDistance(offset) {
    const owner = placeOperator(field(), mane, [4, 10]);
    const enemy = target(owner.state, [4 + offset, 10], {
        locomotion: standardLocomotion(1),
        shiftable: standardShiftable(1),
        blockable: { volume: 1, restrictions: [] },
    }, { locomotion: { mode: "WALK" } });
    let state = chargeAndActivate(enemy.state, owner.ref, 100).state;
    const current = () => enemy.ref.get(state);
    for (let i = 0; i < 120; i++) {
        const before = current().position[0];
        state = step(state, []);
        if (!current().shiftable.unbalance) continue;
        const tick = state.tick;
        state = advanceUntil(state, s => enemy.ref.get(s).shiftable.unbalance === null, 50);
        return { offset, before, distance: current().position[0] - before, ticks: state.tick - tick + 1 };
    }
    assert.fail("Wild Mane did not push");
}
const shifts = [0.7, -0.45, -0.49].map(pushDistance);
console.table(shifts);
assert.ok(shifts[0].distance >= 1.51 && shifts[0].distance <= 1.63);
for (const rear of shifts.slice(1)) assert.ok(Math.abs(rear.distance + 0.09) <= 0.02);

const king = createCivilight(civilight({ ...profile, skillIndex: 2 }, tables));
const hexer = createGnosis(gnosis(profile, tables));
const attributes = { maxHp: 1e7, atk: 0, moveSpeed: 1.2, def: 0, magicResistance: 0, massLevel: 3 };
const resolveEnemy = createEnemyResolver(enemyDatabase);
const standard = resolveEnemy({ id: "enemy_1006_shield_2", level: 0, overwrittenData: null }).definition;
const heavy = resolveEnemy({
    id: "enemy_1006_shield_2", level: 0,
    overwrittenData: { attributes: Object.fromEntries(Object.entries(attributes).map(([key, m_value]) => [key, { m_defined: true, m_value }])) },
}).definition;

function layout(from, column, override, base = heavy) {
    const radius = override ?? base.hitbox.shape.radius;
    const definition = radius === base.hitbox.shape.radius ? base : {
        ...base, hitbox: { shape: { ...base.hitbox.shape, radius } },
    };
    const blocker = placeOperator(field(), king, [4, 9]);
    const caster = placeOperator(blocker.state, hexer, [column, 10]);
    const startPosition = [from === "left" ? 0 : 8, 9];
    const destination = { type: "MOVE", position: [from === "left" ? 8 : 1, 9] };
    const enemy = spawn(caster.state, definition, startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: from === "left" ? "RIGHT" : "LEFT" },
        route: { plan: { startPosition, destination, checkpoints: [] }, offset: [0, 0] },
    });
    const blocked = s => enemy.ref.get(s)?.blockable.relation?.blocker === blocker.ref;
    let state = advanceUntil(enemy.state, blocked, 600);
    const [x, y] = enemy.ref.get(state).position;
    let releases = 0, hits = 0, damage = 0;
    for (let i = 0; i < 180; i++) {
        state = step(state, []);
        assert.ok(blocked(state));
        for (const event of state.events) {
            if (event.type === "ACTION_RELEASED" && event.sourceUnitId === caster.ref.id) releases++;
            if (event.type !== "DAMAGE" || event.targetUnitId !== enemy.ref.id) continue;
            hits++;
            damage += event.amount;
        }
    }
    const inRange = from === "left" ? column === 4 : column === 5;
    assert.equal(y, 9);
    assert.ok(Math.abs(x - (from === "left" ? 3.3 : 4.7)) < 0.05);
    const matches = inRange ? releases >= 2 && damage > 500 : releases === 0 && damage === 0;
    return { from, column, radius, x: +x.toFixed(5), releases, hits, damage, inRange, matches };
}
for (const radius of [0.2, undefined]) {
    const records = [["right", 5], ["right", 7], ["left", 5], ["left", 4]]
        .map(([from, column]) => layout(from, column, radius));
    console.table(records);
    console.log("Gnosis matched %d/4", records.filter(row => row.matches).length);
    if (radius === undefined) assert.ok(records.every(row => row.matches));
}
console.log("Level 0 heavy defender leader, no stat overrides");
console.table([layout("left", 5, 0.2, standard), layout("left", 5, undefined, standard)]);
