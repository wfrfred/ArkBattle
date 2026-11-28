import { assertFiniteNumber } from "../../core/common/assert.js";
import type { MotionMode } from "../../core/battlefield/navigation/state.js";
import type { WorldPosition } from "../../core/geometry/coordinate.js";
import type { Checkpoint, Destination, Plan } from "../../core/unit/capability/route/capability.js";
import { secondsToTicks } from "../../core/tick.js";
import { parseTilePosition } from "../../data/level.js";
import { boolean, denseArray, record } from "../../data/json.js";

export interface Route {
    readonly plan: Plan;
    readonly mode: MotionMode;
    readonly spawnOffset: WorldPosition;
    readonly spawnRandomRange: WorldPosition;
}

type NativeCheckpoint =
    | Extract<Checkpoint, { readonly type: "MOVE" }>
    | (Omit<Extract<Checkpoint, { readonly type: "MOVE" }>, "type"> & {
          readonly type: "PATROL_MOVE";
      })
    | Exclude<Checkpoint, { readonly type: "MOVE" | "TRACE" | "GOTO" }>
    | { readonly type: "ALERT" };

function number(value: unknown, name: string): number {
    assertFiniteNumber(value, name);

    return value;
}

function offset(value: unknown, name: string): WorldPosition {
    const data = record(value, name);

    return [number(data.x, `${name}.x`), number(data.y, `${name}.y`)];
}

const waitAnchors = {
    WAIT_FOR_SECONDS: "ENTER",
    WAIT_FOR_PLAY_TIME: "BATTLE",
    WAIT_CURRENT_WAVE_TIME: "WAVE",
    WAIT_CURRENT_FRAGMENT_TIME: "FRAGMENT",
} as const;

function checkpoint(value: unknown): NativeCheckpoint {
    const data = record(value, "checkpoint");

    switch (data.type) {
        case "MOVE":
        case "PATROL_MOVE":
            if (data.reachDistance !== undefined && data.reachDistance !== 0) {
                throw new TypeError("checkpoint.reachDistance is not supported");
            }

            return {
                type: data.type,
                position: parseTilePosition(data.position, "checkpoint.position"),
                offset: offset(data.reachOffset, "checkpoint.reachOffset"),
                randomizeOffset: boolean(
                    data.randomizeReachOffset,
                    "checkpoint.randomizeReachOffset",
                ),
            };

        case "WAIT_FOR_SECONDS":
        case "WAIT_FOR_PLAY_TIME":
        case "WAIT_CURRENT_FRAGMENT_TIME":
        case "WAIT_CURRENT_WAVE_TIME":
            return {
                type: "WAIT",
                anchor: waitAnchors[data.type],
                tick: Math.max(
                    0,
                    secondsToTicks(number(data.time, "checkpoint.time"), "checkpoint.time"),
                ),
                timer: null,
            };

        case "APPEAR_AT_POS":
            return {
                type: "APPEAR",
                position: parseTilePosition(data.position, "checkpoint.position"),
                offset: offset(data.reachOffset, "checkpoint.reachOffset"),
            };

        case "DISAPPEAR":
        case "ALERT":
            // ALERT is a presentation event, retained only while compiling patrol boundaries.
            return { type: data.type };

        default:
            throw new RangeError("unsupported route checkpoint type");
    }
}

function compileCheckpoints(source: readonly NativeCheckpoint[]): readonly Checkpoint[] {
    const checkpoints: Checkpoint[] = [];
    const indices: number[] = [];

    for (const [index, current] of source.entries()) {
        indices.push(checkpoints.length);

        if (current.type === "MOVE" || current.type === "PATROL_MOVE") {
            checkpoints.push({ ...current, type: "MOVE" });

            if (
                current.type === "PATROL_MOVE" &&
                (index + 1 === source.length || source[index + 1]!.type === "MOVE")
            ) {
                let start = index;

                while (start > 0 && source[start - 1]!.type !== "MOVE") {
                    start--;
                }
                if (start < index) {
                    checkpoints.push({ type: "GOTO", index: indices[start]! });
                }
            }
        } else if (current.type !== "ALERT") {
            checkpoints.push(current);
        }
    }

    return checkpoints;
}

export function parseRouteDefinition(
    value: unknown,
    destinationType: Destination["type"] = "EXIT",
): Route {
    const data = record(value, "route");
    const motionMode = data.motionMode;
    if (motionMode !== "WALK" && motionMode !== "FLY") {
        throw new RangeError("unsupported route motion mode");
    }
    if (data.allowDiagonalMove !== undefined && data.allowDiagonalMove !== true) {
        throw new TypeError("route.allowDiagonalMove must be true when supplied");
    }
    if (data.visitEveryTileCenter !== undefined && data.visitEveryTileCenter !== false) {
        throw new TypeError("route.visitEveryTileCenter is not supported");
    }
    if (data.visitEveryNodeCenter !== undefined && data.visitEveryNodeCenter !== false) {
        throw new TypeError("route.visitEveryNodeCenter is not supported");
    }

    const checkpoints = denseArray(data.checkpoints, "route.checkpoints").map(checkpoint);
    const spawnRandomRange = offset(data.spawnRandomRange, "route.spawnRandomRange");
    if (spawnRandomRange.some((halfWidth) => halfWidth < 0)) {
        throw new RangeError("route.spawnRandomRange must be nonnegative");
    }

    const requireFinish = boolean(data.visitEveryCheckPoint, "route.visitEveryCheckPoint");
    const endPosition =
        data.endPosition === null ? null : parseTilePosition(data.endPosition, "route.endPosition");
    let destination: Destination | null = null;
    if (endPosition !== null) {
        destination =
            destinationType === "MOVE"
                ? { type: "MOVE", position: endPosition }
                : { type: "EXIT", position: endPosition, requireFinish };
    }

    return {
        mode: motionMode,
        plan: {
            startPosition: parseTilePosition(data.startPosition, "route.startPosition"),
            destination,
            checkpoints: compileCheckpoints(checkpoints),
        },
        spawnOffset: offset(data.spawnOffset, "route.spawnOffset"),
        spawnRandomRange,
    };
}
