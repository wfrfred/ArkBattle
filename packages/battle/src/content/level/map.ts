import {
    create as createMap,
    type BlockEdge,
    type Map as BattlefieldMap,
    type Marker,
} from "../../core/battlefield/map/map.js";
import {
    create as createTile,
    type Placement,
    type Elevation,
    type Passability,
    type SiteCondition,
} from "../../core/battlefield/map/tile.js";
import type { Terrain } from "../../core/battlefield/map/terrain.js";
import { Tiles } from "../../core/battlefield/map/tiles.js";
import {
    normal,
    woodenWall,
    yinYang,
    yinYangSwitch,
    hole,
    infection,
    grassland,
    speedup,
    mire,
    deepsea,
    smog,
    type DeepseaParams,
    type MireParams,
} from "../terrain/definition.js";
import * as conditions from "../terrain/condition.js";
import type { TilePosition } from "../../core/geometry/coordinate.js";
import { Direction } from "../../core/geometry/direction.js";
import {
    parseBlackboard,
    value as blackboardValue,
    type BlackboardEntry,
} from "../../data/blackboard.js";
import { secondsToTicks } from "../../core/tick.js";
import { parseMapMatrix, parseTilePosition } from "../../data/level.js";
import { boolean, denseArray, record, string, type JsonObject } from "../../data/json.js";
import { getPrefabComponent, parsePrefabExtraction } from "../../data/prefab.js";

export interface TileContext {
    readonly tileKey: string;
    readonly position: TilePosition;
}

export interface MapOptions {
    readonly mire: MireParams | null;
    readonly deepsea: DeepseaParams | null;
    readonly tileDeploymentPrefabs: readonly JsonObject[];
    readonly consumeTileBlackboard?: (context: TileContext, entry: BlackboardEntry) => boolean;
}

const ORDINARY_TILE_KEYS = new Set([
    "tile_forbidden",
    "tile_road",
    "tile_floor",
    "tile_wall",
    "tile_achand",
    "tile_fence_bound",
    "tile_start",
    "tile_end",
    "tile_telin",
    "tile_telout",
]);

const MARKER_TYPES: Readonly<Record<string, Marker["type"]>> = {
    tile_start: "START",
    tile_end: "END",
    tile_telin: "TELEPORT_IN",
    tile_telout: "TELEPORT_OUT",
};

function requireEmpty(value: unknown, name: string): void {
    if (value !== undefined && value !== null && denseArray(value, name).length !== 0) {
        throw new TypeError(`${name} is not supported`);
    }
}

function elevation(value: unknown): Elevation {
    if (value !== "LOWLAND" && value !== "HIGHLAND") {
        throw new TypeError("unsupported tile height type");
    }

    return value;
}

function placement(value: unknown): Placement {
    if (value !== "NONE" && value !== "MELEE" && value !== "RANGED" && value !== "ALL") {
        throw new TypeError("unsupported tile buildable type");
    }

    return value;
}

function passability(value: unknown, name: string): Passability {
    if (value !== "NONE" && value !== "WALK_ONLY" && value !== "FLY_ONLY" && value !== "ALL") {
        throw new TypeError(`unsupported ${name}`);
    }

    return value;
}

const CONDITIONS: readonly (readonly [number, SiteCondition])[] = [
    [1, conditions.normal],
    [2, conditions.deepsea],
    [4, conditions.tide],
    [8, conditions.night],
    [32, conditions.brokenWalkway],
];

const SUPPORTED_MASK = CONDITIONS.reduce((result, [bit]) => result | bit, 0);

export function parseSiteCondition(value: unknown, name: string): SiteCondition | null {
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > 0xffff_ffff ||
        (value & ~SUPPORTED_MASK) !== 0
    ) {
        throw new RangeError(`${name} contains an unsupported advanced buildable mask`);
    }
    if (value === 0) {
        return null;
    }

    const condition = CONDITIONS.find(([bit]) => bit === value)?.[1];
    if (condition === undefined) {
        throw new TypeError(`${name} requires multiple site conditions`);
    }

    return condition;
}

function parseTileDeploymentPrefab(value: unknown) {
    const source = parsePrefabExtraction(value);
    const tile = getPrefabComponent(source, "_tileKey");

    if (tile._tileKey !== source.prefabKey) {
        throw new TypeError(`tile key does not match prefab key ${source.prefabKey}`);
    }

    const forceBoxCollider =
        tile._forceBoxCollider === 0 || tile._forceBoxCollider === 1
            ? tile._forceBoxCollider === 1
            : tile._forceBoxCollider;

    return {
        siteCondition: parseSiteCondition(
            tile._advancedBuildableMask,
            "tile _advancedBuildableMask",
        ),
        forceBoxCollider:
            forceBoxCollider === undefined
                ? false
                : boolean(forceBoxCollider, "tile _forceBoxCollider"),
    };
}

function tileBlackboard(value: unknown): readonly BlackboardEntry[] {
    if (value === null || value === undefined) {
        return [];
    }

    return parseBlackboard(value, "tile blackboard", {
        allowEmptyKeys: true,
        allowMissingValueStr: true,
    });
}

function parseTile(
    value: unknown,
    position: TilePosition,
    options: MapOptions,
    tiles: Tiles,
    prefabs: Map<string, ReturnType<typeof parseTileDeploymentPrefab> | undefined>,
): { readonly tiles: Tiles; readonly marker: Marker | null } {
    const source = record(value, "tile definition");
    const tileKey = string(source.tileKey, "tile key");

    requireEmpty(source.effects, `${tileKey} effects`);

    if (source.playerSideMask !== undefined && source.playerSideMask !== "ALL") {
        throw new TypeError(`unsupported player side mask for ${tileKey}`);
    }

    const blackboard = tileBlackboard(source.blackboard);
    const consumed = new Set<string>();
    const heightType = elevation(source.heightType);
    const buildableType = placement(source.buildableType);
    const passableMask = passability(source.passableMask, "tile passable mask");
    const blockable = blackboard.find((entry) => entry.key === "tile_blockable");
    if (blockable !== undefined) {
        if (blockable.valueStr !== null) {
            throw new TypeError("tile_blockable requires a numeric blackboard value");
        }

        consumed.add(blockable.key);
    }

    function finish(terrain: Terrain, walkCost = 1) {
        const context = { tileKey, position };

        for (const entry of blackboard) {
            if (
                !consumed.has(entry.key) &&
                options.consumeTileBlackboard?.(context, entry) !== true
            ) {
                throw new TypeError(`unconsumed blackboard ${entry.key} for ${tileKey}`);
            }
        }

        if (!prefabs.has(tileKey)) {
            const extraction = options.tileDeploymentPrefabs.find(
                (entry) => entry.prefabKey === tileKey,
            );
            prefabs.set(
                tileKey,
                extraction === undefined ? undefined : parseTileDeploymentPrefab(extraction),
            );
        }

        const prefab = prefabs.get(tileKey);
        const tile = createTile({
            terrain,
            initial: {
                elevation: heightType,
                allowsBlocking:
                    blockable === undefined ? heightType === "LOWLAND" : blockable.value !== 0,
                placement: buildableType,
                passability: passableMask,
                collision:
                    heightType === "HIGHLAND" || prefab?.forceBoxCollider === true
                        ? { type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] }
                        : null,
                siteCondition:
                    prefab === undefined
                        ? parseSiteCondition(
                              source.advancedBuildableMask ?? (tileKey === "tile_deepsea" ? 2 : 1),
                              "tile advanced buildable mask",
                          )
                        : prefab.siteCondition,
                walkCost,
            },
        });
        const markerType = MARKER_TYPES[tileKey];

        return {
            tiles: tiles.add(tile),
            marker: markerType === undefined ? null : { type: markerType, position },
        };
    }

    function parameter(key: string): number {
        const result = blackboardValue(blackboard, key);
        consumed.add(key);

        return result;
    }

    switch (tileKey) {
        case "tile_wooden_wall":
            return finish(woodenWall.create({}));

        case "tile_yinyang_switch":
            return finish(yinYangSwitch.create({}));

        case "tile_yinyang_road":
        case "tile_yinyang_wall": {
            const dynamic = parameter("dynamic");
            if (dynamic !== 0 && dynamic !== 1) {
                throw new RangeError("expected a yin-yang mode of zero or one");
            }

            return finish(
                yinYang.create({
                    yang: dynamic === 1,
                    same: parameter("buff_yinyang[same].atk_scale"),
                    different: parameter("buff_yinyang[diff].atk_scale"),
                }),
            );
        }

        case "tile_duel_grassland":
            return finish(grassland.create({}));

        case "tile_speedup":
            return finish(
                speedup.create({
                    attackSpeedBonus: parameter("attack_speed"),
                    moveSpeedMultiplier: parameter("move_speed"),
                }),
            );

        case "tile_infection":
            return finish(
                infection.create({
                    damage: parameter("damage"),
                    attackBonusRatio: parameter("atk"),
                    attackSpeedBonus: parameter("attack_speed"),
                    durationTicks: secondsToTicks(parameter("duration"), "infection duration"),
                }),
            );

        case "tile_mire":
            if (options.mire === null) {
                throw new TypeError("mire controller parameters must be supplied explicitly");
            }

            return finish(mire.create(options.mire));

        case "tile_deepsea":
            if (options.deepsea === null) {
                throw new TypeError("deepsea controller parameters must be supplied explicitly");
            }

            return finish(deepsea.create(options.deepsea));

        case "tile_smog":
            return finish(smog.create({}));

        case "tile_hole":
            return finish(hole.create({}), 1_000_000);

        default:
            if (!ORDINARY_TILE_KEYS.has(tileKey)) {
                throw new TypeError(`unsupported tile key ${tileKey}`);
            }

            return finish(normal.create({}));
    }
}

function parseBlockEdge(value: unknown): BlockEdge {
    const source = record(value, "block edge");
    const direction = source.direction;
    if (!Direction.is(direction)) {
        throw new TypeError("unsupported block edge direction");
    }

    return {
        position: parseTilePosition(source.pos, "block edge position"),
        direction,
        blockMask: passability(source.blockMask, "block edge mask"),
    };
}

export function parseBattlefieldMap(value: unknown, options: MapOptions): BattlefieldMap {
    const source = record(value, "map data");
    requireEmpty(source.tags, "map tags");
    requireEmpty(source.effects, "map effects");
    requireEmpty(source.layerRects, "map layers");

    const definitions = denseArray(source.tiles, "tile definitions");
    const matrix = parseMapMatrix(source.map, definitions.length);
    const columns = matrix[0]!.length;
    const prefabs = new Map<string, ReturnType<typeof parseTileDeploymentPrefab> | undefined>();
    let tiles = Tiles.empty();
    const markers: Marker[] = [];

    for (let row = 0; row < matrix.length; row++) {
        const sourceRowIndex = matrix.length - row - 1;
        const rawRow = matrix[sourceRowIndex]!;

        for (let col = 0; col < columns; col++) {
            const definitionIndex = rawRow[col]!;

            const parsed = parseTile(
                definitions[definitionIndex],
                [col, row],
                options,
                tiles,
                prefabs,
            );
            tiles = parsed.tiles;

            if (parsed.marker !== null) {
                markers.push(parsed.marker);
            }
        }
    }

    const blockEdges =
        source.blockEdges === null || source.blockEdges === undefined
            ? []
            : denseArray(source.blockEdges, "block edges").map(parseBlockEdge);

    return createMap(matrix.length, columns, tiles, markers, blockEdges);
}
