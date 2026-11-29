import {
    initialCard,
    initialEffect,
    initialUnit,
    initialize,
    type State as BattleState,
} from "@arkbattle/core/battle/index.js";
import { create as createMap, type Marker } from "@arkbattle/core/battlefield/map/map.js";
import { create as createTile, type Elevation, type Placement } from "@arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "@arkbattle/core/battlefield/map/tiles.js";
import type { Terrain } from "@arkbattle/core/battlefield/map/terrain.js";
import { Tile, type TilePosition } from "@arkbattle/core/geometry/coordinate.js";
import { Hooks } from "@arkbattle/core/hook.js";
import { createRng } from "@arkbattle/core/common/rng.js";
import { TICKS_PER_SECOND } from "@arkbattle/core/tick.js";
import type { Spawn } from "@arkbattle/core/battle/schedule/index.js";
import * as melantha from "@arkbattle/content/operators/guard/dreadnought/melantha/unit.js";
import { createCard as createMelanthaCard } from "@arkbattle/content/operators/guard/dreadnought/melantha/card.js";
import type { Parameters as MelanthaParameters } from "@arkbattle/content/operators/guard/dreadnought/melantha/parameters.js";
import * as mudrock from "@arkbattle/content/operators/defender/juggernaut/mudrock/unit.js";
import { createCard as createMudrockCard } from "@arkbattle/content/operators/defender/juggernaut/mudrock/card.js";
import type { Parameters as MudrockParameters } from "@arkbattle/content/operators/defender/juggernaut/mudrock/parameters.js";
import * as hound from "@arkbattle/content/enemies/hound/unit.js";
import type { Parameters as HoundParameters } from "@arkbattle/content/enemies/hound/parameters.js";
import * as crossbowman from "@arkbattle/content/enemies/crossbowman/unit.js";
import type { Parameters as CrossbowmanParameters } from "@arkbattle/content/enemies/crossbowman/parameters.js";
import * as crate from "@arkbattle/content/devices/crate.js";
import * as shootingPlatform from "@arkbattle/content/devices/shooting-platform.js";
import * as siteConditions from "@arkbattle/content/terrain/condition.js";
import { createTerrainEffect } from "@arkbattle/content/terrain/controller.js";
import { hole, infection, mire, normal, smog } from "@arkbattle/content/terrain/definition.js";
import { createExtendedPool, type OperatorEntry } from "./operators.js";

export const MAX_SQUAD_SIZE = 12;

export interface SandboxScenarioOptions {
    readonly squadSeed?: number;
    readonly pinnedIds?: readonly string[];
}

export interface SandboxScenario {
    readonly title: string;
    readonly subtitle: string;
    readonly createInitialState: () => BattleState;
    readonly resolveLabel: (definitionId: string) => string;
    readonly attackRangesByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
    readonly skillRangesByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
}

const LABELS: Readonly<Record<string, string>> = {
    char_208_melan: "玫兰莎",
    char_311_mudrok: "泥岩",
    enemy_1000_gopro: "源石虫·猎狗",
    enemy_1003_ncbow: "弩手",
    trap_1105_accrate: "整理箱",
    trap_1106_achplat: "射击台",
};

function createMelanthaParams(): MelanthaParameters {
    return {
        groupTags: ["rhodes"],
        attributes: {
            maxHp: 2745,
            attack: 738,
            defense: 155,
            resistance: 0,
            recoverySpeed: 0,
            attackSpeed: 100,
            taunt: 0,
            baseAttackTime: 1.5,
            blockCapacity: 1,
            cost: 13,
            redeployTime: 70,
        },
        attack: {
            range: [
                [0, 0],
                [1, 0],
            ],
        },
        s1: {
            id: "skcom_atk_up[1]",
            cost: 28,
            durationTicks: 25 * TICKS_PER_SECOND,
            sp: {
                initial: 18,
                capacity: 28,
                recovery: { type: "TIME" },
                recoverySpeed: { default: 1, min: 0, max: null },
                recoveryMultiplier: { default: 1, min: 0, max: null },
            },
            trigger: "MANUAL",
            attackBonus: 0.5,
        },
        talentBonus: 0.08,
    };
}

function createMudrockParams(): MudrockParameters {
    const surrounding: readonly TilePosition[] = [
        [-1, 1],
        [0, 1],
        [1, 1],
        [-1, 0],
        [0, 0],
        [1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
    ];

    return {
        groupTags: ["rhodes"],
        attributes: {
            maxHp: 4428,
            attack: 882,
            defense: 662,
            resistance: 10,
            recoverySpeed: 0,
            attackSpeed: 100,
            taunt: 0,
            baseAttackTime: 1.6,
            blockCapacity: 3,
            cost: 34,
            redeployTime: 70,
        },
        normalAttack: {
            range: [
                [0, 0],
                [1, 0],
            ],
        },
        s2Skill: {
            id: "skchr_mudrok_2",
            range: surrounding,
            sp: {
                initial: 0,
                capacity: 4,
                recovery: { type: "HIT", amount: 1 },
                recoverySpeed: { default: 0, min: 0, max: null },
                recoveryMultiplier: { default: 1, min: 0, max: null },
            },
            trigger: "AUTO",
            cost: 4,
        },
        s2Action: {
            range: surrounding,
            attackScale: 2.7,
            healRatio: 0.06,
            stunChance: 0.3,
            stunTicks: Math.round(1.2 * TICKS_PER_SECOND),
        },
        shield: {
            interval: 9 * TICKS_PER_SECOND,
            initialLayers: 1,
            capacity: 3,
            healRatio: 0.2,
            extraSp: 1,
            sarkazResistance: 0.3,
            blockedDamageScale: 1,
        },
    };
}

function createHoundParams(): HoundParameters {
    return {
        maxHp: 1350,
        attack: 230,
        defense: 40,
        resistance: 0,
        elementResistance: 0,
        damageResistance: 0,
        recoverySpeed: 0,
        attackSpeed: 100,
        taunt: 0,
        baseAttackTime: 1.4,
        moveSpeedPerSecond: 1.45,
        massLevel: 0,
        filterTags: [],
        rank: "NORMAL",
        notCountInTotal: false,
        lifePointLoss: 1,
        delayToBornTicks: 0,
    };
}

function createCrossbowmanParams(): CrossbowmanParameters {
    return {
        maxHp: 1850,
        attack: 310,
        defense: 110,
        resistance: 0,
        elementResistance: 0,
        damageResistance: 0,
        recoverySpeed: 0,
        attackSpeed: 100,
        taunt: 0,
        baseAttackTime: 2.6,
        moveSpeedPerSecond: 0.85,
        massLevel: 1,
        rangeRadius: 2.4,
        filterTags: [],
        rank: "NORMAL",
        notCountInTotal: false,
        lifePointLoss: 1,
        delayToBornTicks: 0,
    };
}

function makeTile(
    elevation: Elevation,
    placement: Placement,
    terrain: Terrain,
    walkCost = 1,
) {
    return createTile({
        terrain,
        initial: {
            elevation,
            allowsBlocking: elevation === "LOWLAND" && terrain.definition !== hole,
            placement,
            passability: elevation === "HIGHLAND" ? "FLY_ONLY" : "ALL",
            collision:
                elevation === "HIGHLAND"
                    ? { type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] }
                    : null,
            siteCondition: siteConditions.normal,
            walkCost,
        },
    });
}

function buildSandboxMap() {
    // 10 columns (0..9) x 6 rows (0..5), row 0 at bottom, row 5 at top.
    const layout = [
        "##RRRRRR##", // row 5 (top highland flank)
        "E.M..O..GS", // row 4 (upper lane, infection at [5,4], smog at [8,4], red gate [9,4])
        "#.RRRR..##", // row 3 (central highland island)
        "E....M...R", // row 2 (mid lane, blue exit [0,2], mire at [5,2])
        "#..H.RRRR#", // row 1 (hole at [3,1], highland at [5..8,1])
        "##......GS", // row 0 (lower lane, red gate [9,0])
    ];
    const rows = layout.length;
    const columns = layout[0]!.length;

    const infectionTerrain = infection.create({
        damage: 80,
        attackBonusRatio: 0.35,
        attackSpeedBonus: 35,
        durationTicks: 8 * TICKS_PER_SECOND,
    });
    const mireTerrain = mire.create({
        stackIntervalTicks: TICKS_PER_SECOND,
        massThreshold: 2,
        attackSpeedPerStack: -0.1,
        moveSpeedRatioPerStack: -0.1,
        maxStacks: 5,
    });

    let tiles = Tiles.empty();
    const markers: Marker[] = [];

    for (let row = 0; row < rows; row++) {
        const line = layout[rows - 1 - row]!;

        for (let col = 0; col < columns; col++) {
            const ch = line[col]!;

            switch (ch) {
                case "#":
                    tiles = tiles.add(makeTile("HIGHLAND", "NONE", normal.create({})));
                    break;

                case "R":
                    tiles = tiles.add(makeTile("HIGHLAND", "RANGED", normal.create({})));
                    break;

                case "H":
                    tiles = tiles.add(makeTile("LOWLAND", "NONE", hole.create({}), 1_000_000));
                    break;

                case "O":
                    tiles = tiles.add(makeTile("LOWLAND", "MELEE", infectionTerrain));
                    break;

                case "M":
                    tiles = tiles.add(makeTile("LOWLAND", "MELEE", mireTerrain));
                    break;

                case "G":
                    tiles = tiles.add(makeTile("LOWLAND", "MELEE", smog.create({})));
                    break;

                case "S":
                    tiles = tiles.add(makeTile("LOWLAND", "NONE", normal.create({})));
                    markers.push({ type: "START", position: [col, row] });
                    break;

                case "E":
                    tiles = tiles.add(makeTile("LOWLAND", "NONE", normal.create({})));
                    markers.push({ type: "END", position: [col, row] });
                    break;

                default:
                    tiles = tiles.add(makeTile("LOWLAND", "MELEE", normal.create({})));
                    break;
            }
        }
    }

    return createMap(rows, columns, tiles, markers, []);
}

function selectSquad(
    pool: readonly OperatorEntry[],
    options?: SandboxScenarioOptions,
): readonly OperatorEntry[] {
    const selected: OperatorEntry[] = [];
    const chosenIds = new Set<string>();

    for (const id of options?.pinnedIds ?? []) {
        const match = pool.find((entry) => entry.id === id);
        if (match !== undefined && !chosenIds.has(match.id) && selected.length < MAX_SQUAD_SIZE) {
            selected.push(match);
            chosenIds.add(match.id);
        }
    }

    const remaining = pool.filter((entry) => !chosenIds.has(entry.id));
    const seed =
        options?.squadSeed ?? (Math.floor(Math.random() * 0x7ffffffe) + 1);
    const rng = createRng(seed);

    for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const temp = remaining[i]!;
        remaining[i] = remaining[j]!;
        remaining[j] = temp;
    }

    for (const entry of remaining) {
        if (selected.length >= MAX_SQUAD_SIZE) {
            break;
        }
        selected.push(entry);
    }

    return selected;
}

export function createSandboxScenario(options?: SandboxScenarioOptions): SandboxScenario {
    const melanthaParams = createMelanthaParams();
    const mudrockParams = createMudrockParams();
    const houndParams = createHoundParams();
    const crossbowmanParams = createCrossbowmanParams();

    const melanthaDef = melantha.create(melanthaParams);
    const mudrockDef = mudrock.create(mudrockParams);
    const houndDef = hound.create(houndParams);
    const crossbowmanDef = crossbowman.create(crossbowmanParams);

    const crateDef = crate.create({
        maxHp: 2500,
        recoverySpeed: 0,
        taunt: 0,
        groupTags: [],
    });
    const platformDef = shootingPlatform.create({
        maxHp: 2500,
        recoverySpeed: 0,
        taunt: 0,
        groupTags: [],
    });

    const extended = createExtendedPool();
    const operatorPool: readonly OperatorEntry[] = [
        {
            id: melanthaDef.id,
            label: LABELS[melanthaDef.id]!,
            card: initialCard({
                definition: createMelanthaCard(melanthaParams),
                unitDefinition: melanthaDef,
            }),
            effects: [],
            attackRange: melanthaParams.attack.range,
        },
        {
            id: mudrockDef.id,
            label: LABELS[mudrockDef.id]!,
            card: initialCard({
                definition: createMudrockCard(mudrockParams),
                unitDefinition: mudrockDef,
            }),
            effects: [],
            attackRange: mudrockParams.normalAttack.range,
            skillRange: mudrockParams.s2Skill.range,
        },
        ...extended.operators,
    ];

    const labels: Record<string, string> = {
        ...LABELS,
        ...extended.extraLabels,
    };
    const attackRangesByUnitDefId = new Map<string, readonly TilePosition[]>(
        extended.extraAttackRanges,
    );
    const skillRangesByUnitDefId = new Map<string, readonly TilePosition[]>();

    for (const entry of operatorPool) {
        labels[entry.id] = entry.label;
        attackRangesByUnitDefId.set(entry.id, entry.attackRange);
        if (entry.skillRange !== undefined) {
            skillRangesByUnitDefId.set(entry.id, entry.skillRange);
        }
    }

    const upperPlan = {
        startPosition: [9, 4] as TilePosition,
        destination: { type: "EXIT" as const, position: [0, 4] as TilePosition, requireFinish: true },
        checkpoints: [
            { type: "MOVE" as const, position: [6, 4] as TilePosition, offset: [0, 0] as const, randomizeOffset: false },
            { type: "MOVE" as const, position: [1, 4] as TilePosition, offset: [0, 0] as const, randomizeOffset: false },
        ],
    };

    const lowerPlan = {
        startPosition: [9, 0] as TilePosition,
        destination: { type: "EXIT" as const, position: [0, 2] as TilePosition, requireFinish: true },
        checkpoints: [
            { type: "MOVE" as const, position: [4, 0] as TilePosition, offset: [0, 0] as const, randomizeOffset: false },
            { type: "MOVE" as const, position: [4, 2] as TilePosition, offset: [0, 0] as const, randomizeOffset: false },
            { type: "MOVE" as const, position: [1, 2] as TilePosition, offset: [0, 0] as const, randomizeOffset: false },
        ],
    };

    const spawnEntry = (
        definition: Spawn["definition"],
        plan: Spawn["plan"],
        atSeconds: number,
    ): Spawn => ({
        definition,
        plan,
        mode: "WALK",
        offset: [0, 0],
        randomRange: [0.06, 0.06],
        atTick: Math.round(atSeconds * TICKS_PER_SECOND),
        wait: "WAVE",
        statistics: "NORMAL",
        lifePointLoss: 1,
    });

    const createInitialState = (): BattleState => {
        const squad = selectSquad(operatorPool, options);

        return initialize({
            moveMultiplier: 1,
            pushMultiplier: 0.5,
            rngState: 20261129,
            map: buildSandboxMap(),
            deployment: {
                costCeiling: 99,
                dp: {
                    initial: 36,
                    min: 0,
                    max: 99,
                    recoveryInterval: TICKS_PER_SECOND,
                },
                slot: { limit: 8 },
            },
            lifePoints: { balance: 3, temporary: 0 },
            initialCards: squad.map((entry) => entry.card),
            initialEffects: [
                initialEffect({
                    definition: createTerrainEffect(infection, null),
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(mire, null),
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(smog, null),
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(hole, null),
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                ...squad.flatMap((entry) => entry.effects),
            ],
            initialUnits: [
                initialUnit({
                    definition: crateDef,
                    position: Tile.center([7, 2]),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile: [7, 2], direction: null } },
                }),
                initialUnit({
                    definition: platformDef,
                    position: Tile.center([3, 2]),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile: [3, 2], direction: null } },
                }),
            ],
            schedule: {
                waves: [
                    {
                        preDelayTicks: 30,
                        postDelayTicks: 60,
                        maxWaitingTicks: null,
                        fragments: [
                            {
                                preDelayTicks: 0,
                                entries: [
                                    spawnEntry(houndDef, upperPlan, 0),
                                    spawnEntry(houndDef, lowerPlan, 2),
                                    spawnEntry(crossbowmanDef, upperPlan, 4),
                                    spawnEntry(houndDef, lowerPlan, 6.5),
                                    spawnEntry(crossbowmanDef, lowerPlan, 9),
                                    spawnEntry(houndDef, upperPlan, 11),
                                    spawnEntry(houndDef, upperPlan, 12.5),
                                    spawnEntry(crossbowmanDef, upperPlan, 15),
                                    spawnEntry(houndDef, lowerPlan, 16.5),
                                ],
                            },
                        ],
                    },
                ],
                branches: {},
            },
        });
    };

    return {
        title: "ArkBattle · 通用战斗沙盒",
        subtitle: "3D 受控棋盘舞台 · 真实 30 Hz 引擎驱动",
        createInitialState,
        resolveLabel: (id) => labels[id] ?? id,
        attackRangesByUnitDefId,
        skillRangesByUnitDefId,
    };
}
