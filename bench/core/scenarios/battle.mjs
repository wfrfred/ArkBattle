// Fixed-seed, gameplay-shaped scenarios built from pinned game data, without Web.
import fixture from "../../../test/fixtures/arknights/main-mode-units.json" with { type: "json" };
import { initialize, initialEffect, initialUnit } from "../../../dist/core/battle/index.js";
import * as battlefieldHooks from "../../../dist/core/battle/unit-hook.js";
import { create as createMap } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { Hooks } from "../../../dist/core/hook.js";
import { TICKS_PER_SECOND } from "../../../dist/core/tick.js";
import * as units from "../../../dist/core/unit/index.js";
import * as action from "../../../dist/core/unit/capability/action/index.js";
import * as skill from "../../../dist/core/unit/capability/skill/index.js";
import { normal } from "../../../dist/content/terrain/definition.js";
import { loadTables } from "../../../dist/data/load.js";
import { create as createHound } from "../../../dist/content/enemies/hound/unit.js";
import {
    resolve as resolveHound,
    enemyId as houndId,
} from "../../../dist/content/enemies/hound/parameters.js";
import { create as createCrossbowman } from "../../../dist/content/enemies/crossbowman/unit.js";
import {
    resolve as resolveCrossbowman,
    enemyId as crossbowmanId,
} from "../../../dist/content/enemies/crossbowman/parameters.js";
import { create as createMudrock } from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve as resolveMudrock } from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { create as createBubble } from "../../../dist/content/operators/defender/protector/bubble/unit.js";
import { resolve as resolveBubble } from "../../../dist/content/operators/defender/protector/bubble/parameters.js";
import { create as createEstelle } from "../../../dist/content/operators/guard/centurion/estelle/unit.js";
import { resolve as resolveEstelle } from "../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import { create as createEthan } from "../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import { resolve as resolveEthan } from "../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create as createEyjafjalla } from "../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { create as createIndigo } from "../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import { resolve as resolveIndigo } from "../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import { create as createClick } from "../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { resolve as resolveClick } from "../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create as createPodenco } from "../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import { resolve as resolvePodenco } from "../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import { create as createChestnut } from "../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import { resolve as resolveChestnut } from "../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";

const build4 = {
    elite: 2,
    level: 70,
    potential: 6,
    trust: 100,
    module: null,
    skillIndex: 1,
    skillLevel: 10,
};
const build6 = { ...build4, level: 90, potential: 1 };
const FIELD_COLUMNS = 10;
const FIELD_ROWS = 4;
const SPAWNS_PER_FIELD = 40;
const SEED = 7;
const BATTLE_TICKS = 70 * TICKS_PER_SECOND;
const EXTREME_HP = 1_000_000;

async function loadRoster() {
    // The compact test fixture only has three operators. Resolve all nine from
    // the pinned game-data checkout once (outside the timed runs).
    const tables = await loadTables();
    // The defenders occupy two lanes; operators on rows 0 and 3 occupy high ground.
    return [
        [createMudrock(resolveMudrock(build6, tables)), [3, 1]],
        [createBubble(resolveBubble(build4, tables)), [3, 2]],
        [createEstelle(resolveEstelle({ ...build4, skillIndex: 0 }, tables)), [2, 1]],
        [createEthan(resolveEthan(build4, tables)), [4, 1]],
        [createEyjafjalla(resolveEyjafjalla({ ...build6, skillIndex: 2 }, tables)), [3, 0]],
        [createIndigo(resolveIndigo(build4, tables)), [4, 0]],
        [createClick(resolveClick(build4, tables)), [3, 3]],
        [createPodenco(resolvePodenco(build4, tables)), [4, 3]],
        [createChestnut(resolveChestnut(build4, tables)), [2, 3]],
    ];
}

const operators = await loadRoster();

function isAlly(unit) {
    return unit.definition.classification?.side === "ALLY";
}

function maximumAttackSpeed() {
    const id = "bench/extreme-combat";
    const speed = { id, group: null, value: [modifier({ addition: 600 })] };
    const recovery = { id, group: null, value: [modifier({ addition: 9 })] };

    function apply(battle, candidate) {
        const unit = candidate.ref.get(battle);
        if (!unit || !isAlly(unit)) return battle;
        if (action.hasAction(unit)) {
            battle = units.update(battle, unit.ref, action.setSpeedContribution(speed));
        }
        const current = unit.ref.get(battle);
        if (current && skill.hasSkill(current) && skill.hasSp(current)) {
            battle = units.update(
                battle,
                current.ref,
                skill.setSpContribution("recoverySpeed", recovery),
            );
        }
        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle) {
            battle = battlefieldHooks.setHook(battle, battlefieldHooks.entered, {
                id,
                priority: 0,
                invoke: (state, unit) => ({ state: apply(state, unit), value: undefined }),
            });
            for (const unit of units.all(battle)) battle = apply(battle, unit);
            return battle;
        },
        onDisable(battle) {
            battle = battlefieldHooks.removeHook(battle, battlefieldHooks.entered, id);
            for (const unit of units.all(battle)) {
                if (!isAlly(unit)) continue;
                if (action.hasAction(unit)) {
                    battle = units.update(battle, unit.ref, action.removeSpeedContribution(id));
                }
                const current = unit.ref.get(battle);
                if (current && skill.hasSkill(current) && skill.hasSp(current)) {
                    battle = units.update(
                        battle,
                        current.ref,
                        skill.removeSpContribution("recoverySpeed", id),
                    );
                }
            }
            return battle;
        },
    };
}

function mapFor(fields) {
    const columns = fields * FIELD_COLUMNS + fields - 1;
    let tiles = Tiles.empty();
    const terrain = normal.create({});
    for (let row = 0; row < FIELD_ROWS; row++) {
        for (let col = 0; col < columns; col++) {
            const separator = col % (FIELD_COLUMNS + 1) === FIELD_COLUMNS;
            const high = row === 0 || row === FIELD_ROWS - 1;
            tiles = tiles.add(
                createTile({
                    terrain,
                    initial: {
                        elevation: high ? "HIGHLAND" : "LOWLAND",
                        placement: separator ? "NONE" : high ? "RANGED" : "MELEE",
                        passability: separator ? "NONE" : high ? "FLY_ONLY" : "ALL",
                        walkCost: 1,
                        allowsBlocking: !high && !separator,
                        siteCondition: null,
                        collision: null,
                    },
                }),
            );
        }
    }
    return createMap(FIELD_ROWS, columns, tiles, [], []);
}

function makeUnits(fields) {
    const result = [];
    for (let field = 0; field < fields; field++) {
        const offset = field * (FIELD_COLUMNS + 1);
        for (const [definition, [x, y]] of operators) {
            const tile = [offset + x, y];
            result.push(
                initialUnit({
                    definition,
                    position: tile,
                    hooks: Hooks.empty(),
                    initial: {
                        occupancy: { tile, direction: "RIGHT" },
                        facing: { direction: "RIGHT" },
                    },
                }),
            );
        }
    }
    return result;
}

function enemyDefinitions(extreme) {
    const config = { level: 0, overwrittenData: null };
    const hound = resolveHound(
        config,
        fixture.enemies.find((entry) => entry.Key === houndId),
    );
    const crossbowman = resolveCrossbowman(
        config,
        fixture.enemies.find((entry) => entry.Key === crossbowmanId),
    );
    // "Invincible" effects remove attack eligibility. Extra HP instead preserves real
    // damage, hit recovery, statuses, targeting, projectiles and blocking.
    return [
        createHound(extreme ? { ...hound, maxHp: EXTREME_HP } : hound),
        createCrossbowman(extreme ? { ...crossbowman, maxHp: EXTREME_HP } : crossbowman),
    ];
}

function scheduleFor(fields, extreme) {
    const definitions = enemyDefinitions(extreme);
    const entries = [];
    for (let i = 0; i < SPAWNS_PER_FIELD; i++) {
        for (let field = 0; field < fields; field++) {
            const offset = field * (FIELD_COLUMNS + 1);
            const row = (i % 2) + 1;
            entries.push({
                definition: definitions[i % 3 === 1 ? 1 : 0],
                plan: {
                    startPosition: [offset + FIELD_COLUMNS - 1, row],
                    checkpoints: [],
                    destination: { type: "EXIT", position: [offset, row], requireFinish: false },
                },
                mode: "WALK",
                offset: [0, 0],
                randomRange: [0, 0],
                atTick: Math.floor(i / 4) * 180 + (i % 4) * 8,
                wait: "WAVE",
                statistics: "NORMAL",
                lifePointLoss: 1,
            });
        }
    }
    return {
        waves: [
            {
                preDelayTicks: 0,
                postDelayTicks: 0,
                maxWaitingTicks: null,
                fragments: [{ preDelayTicks: 0, entries }],
            },
        ],
        branches: {},
    };
}

function commands(state) {
    const result = [];
    for (const unit of units.all(state)) {
        if (
            isAlly(unit) &&
            skill.hasSkill(unit) &&
            unit.skill.definition.activation?.trigger === "MANUAL" &&
            skill.canActivate(state, unit.skill.ref, null)
        ) {
            result.push({ type: "SKILL", ref: unit.ref, operation: "ACTIVATE" });
        }
    }
    return result;
}

function create(fields, extreme) {
    return {
        state: initialize({
            map: mapFor(fields),
            rngState: SEED,
            moveMultiplier: 1,
            pushMultiplier: 0.5,
            deployment: {
                costCeiling: 99,
                dp: { initial: 0, min: 0, max: 99, recoveryInterval: null },
                slot: { limit: null },
            },
            lifePoints: { balance: 1000, temporary: 0 },
            initialCards: [],
            initialEffects: extreme
                ? [
                      initialEffect({
                          definition: maximumAttackSpeed(),
                          resistable: false,
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }),
                  ]
                : [],
            initialUnits: makeUnits(fields),
            schedule: scheduleFor(fields, extreme),
        }),
        commands,
    };
}

export const battleScenarios = [1, 2].flatMap((fields) =>
    [false, true].map((extreme) => ({
        id: `${extreme ? "extreme" : "normal"}-${fields * 9}`,
        description: `${fields * 9} operators, ${fields * SPAWNS_PER_FIELD} scheduled enemies, ${extreme ? "attack speed ceiling and TIME SP +9/s; enemy max HP 1,000,000" : "normal operator and enemy stats"}`,
        defaultTicks: BATTLE_TICKS,
        create: () => create(fields, extreme),
    })),
);
