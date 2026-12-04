import {
    initialEffect,
    initialUnit,
    initialize,
    type State as BattleState,
} from "arkbattle/core/battle/index.js";
import { create as createMap, type Marker } from "arkbattle/core/battlefield/map/map.js";
import { create as createTile, type Elevation, type Placement } from "arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import type { Terrain } from "arkbattle/core/battlefield/map/terrain.js";
import { createRng } from "arkbattle/core/common/rng.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Hooks } from "arkbattle/core/hook.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import type { Spawn } from "arkbattle/core/battle/schedule/index.js";
import * as hound from "arkbattle/content/enemies/hound/unit.js";
import * as crossbowman from "arkbattle/content/enemies/crossbowman/unit.js";
import * as crate from "arkbattle/content/devices/crate.js";
import * as shootingPlatform from "arkbattle/content/devices/shooting-platform.js";
import * as siteConditions from "arkbattle/content/terrain/condition.js";
import { createTerrainEffect } from "arkbattle/content/terrain/controller.js";
import { hole, infection, mire, normal, smog } from "arkbattle/content/terrain/definition.js";
import { sandboxEnemies, sandboxSkillSlots } from "virtual:sandbox-data";
import type { SpineSkillSlotResolver } from "../projection/spine.js";
import { createOperatorPool, type OperatorEntry } from "./operators.js";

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
    readonly resolveSpineSkillSlot?: SpineSkillSlotResolver;
    readonly skillPreviewsByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
    readonly effectPreviewsByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
}

const NON_OPERATOR_LABELS: Readonly<Record<string, string>> = {
    enemy_1000_gopro: "源石虫·猎狗",
    enemy_1003_ncbow: "弩手",
    trap_1105_accrate: "整理箱",
    trap_1106_achplat: "射击台",
};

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
        "##RRRRRR##",
        "E.M..O..GS",
        "#.RRRR..##",
        "E....M...R",
        "#..H.RRRR#",
        "##......GS",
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
    const seed = options?.squadSeed ?? Math.floor(Math.random() * 0x7ffffffe) + 1;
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
    const houndDef = hound.create(sandboxEnemies.hound);
    const crossbowmanDef = crossbowman.create(sandboxEnemies.crossbowman);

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

    const pool = createOperatorPool();
    const labels: Record<string, string> = {
        ...NON_OPERATOR_LABELS,
        ...pool.extraLabels,
    };
    const skillPreviewsByUnitDefId = new Map<string, readonly TilePosition[]>();

    for (const entry of pool.operators) {
        labels[entry.id] = entry.label;
        if (entry.skillPreview !== undefined) {
            skillPreviewsByUnitDefId.set(entry.id, entry.skillPreview);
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
        const squad = selectSquad(pool.operators, options);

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
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(mire, null),
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(smog, null),
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
                initialEffect({
                    definition: createTerrainEffect(hole, null),
                    resistable: false,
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
        resolveSpineSkillSlot: (definitionId, skillId) => {
            const selection = sandboxSkillSlots[definitionId];
            return selection?.skillId === skillId ? selection.slot : null;
        },
        skillPreviewsByUnitDefId,
        effectPreviewsByUnitDefId: pool.effectPreviews,
    };
}
